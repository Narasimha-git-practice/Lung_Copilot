import ExaminationRequest from '../models/ExaminationRequest.js';
import Notification from '../models/Notification.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ensureLinkedPatientProfile } from '../utils/patientIdentity.js';
import { isValidObjectId } from '../utils/accessControl.js';

/**
 * Helper: create a notification
 */
async function createNotification({ recipient, type, title, message, link = '', relatedId = null, relatedModel = '' }) {
  try {
    await Notification.create({ recipient, type, title, message, link, relatedId, relatedModel });
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err.message);
  }
}

/**
 * Patient submits an examination request to a doctor.
 * POST /api/v1/examination-requests
 */
export async function createExaminationRequest(req, res, next) {
  try {
    const { doctorId, reason, scanId } = req.body;

    if (!doctorId || !isValidObjectId(doctorId)) {
      return res.status(400).json({ success: false, message: 'A valid doctorId is required.' });
    }
    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({ success: false, message: 'Please provide a reason (at least 10 characters).' });
    }

    // Verify doctor exists and is active
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor' || !doctor.isActive) {
      return res.status(404).json({ success: false, message: 'Doctor not found or not available.' });
    }

    // Prevent duplicate ACTIVE (PENDING or ACCEPTED) requests to the same doctor
    const existing = await ExaminationRequest.findOne({
      patient: req.user._id,
      doctor: doctorId,
      status: { $in: ['PENDING', 'ACCEPTED'] },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message:
          existing.status === 'PENDING'
            ? 'You already have a pending request with this doctor.'
            : 'You already have an active accepted consultation with this doctor.',
      });
    }

    // Resolve canonical Patient profile ID from session (never guess by email)
    let patientProfileId = req.user.patientProfileId?._id || req.user.patientProfileId;
    if (!patientProfileId) {
      const linked = await ensureLinkedPatientProfile(req.user);
      patientProfileId = linked?._id || null;
    }

    let linkedScanId = null;
    if (scanId) {
      if (!isValidObjectId(scanId)) {
        return res.status(400).json({ success: false, message: 'Invalid scanId format.' });
      }
      const scanDoc = await Scan.findById(scanId);
      if (!scanDoc) {
        return res.status(404).json({ success: false, message: 'Referenced scan not found.' });
      }
      if (!patientProfileId || scanDoc.patientId.toString() !== patientProfileId.toString()) {
        return res.status(403).json({ success: false, message: 'You can only attach your own chest X-ray studies.' });
      }
      linkedScanId = scanDoc._id;
    }

    const request = await ExaminationRequest.create({
      patient: req.user._id,
      doctor: doctorId,
      patientProfile: patientProfileId,
      scanId: linkedScanId,
      reason: reason.trim(),
      status: 'PENDING',
    });

    await createNotification({
      recipient: doctorId,
      type: 'EXAMINATION_REQUEST',
      title: 'New Examination Request',
      message: `${req.user.name} has sent you an examination request.`,
      link: `/doctor/patient-requests`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'EXAMINATION_REQUEST_CREATED',
      category: 'EXAMINATION',
      targetModel: 'ExaminationRequest',
      targetId: request._id,
      details: { doctorId, patientProfile: patientProfileId },
    });

    const populated = await ExaminationRequest.findById(request._id)
      .populate('doctor', 'name email department specialization')
      .populate('patient', 'name email role')
      .populate('patientProfile', 'patientId name');

    return res.status(201).json({ success: true, request: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * List examination requests scoped strictly by authenticated role.
 * GET /api/v1/examination-requests
 */
export async function listExaminationRequests(req, res, next) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (parsedPage - 1) * parsedLimit;
    const filter = {};

    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'doctor') {
      filter.doctor = req.user._id;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (status) filter.status = status;

    const [docs, total] = await Promise.all([
      ExaminationRequest.find(filter)
        .populate('patient', 'name email phone')
        .populate('doctor', 'name email department specialization')
        .populate('patientProfile', 'patientId name age gender symptoms assignedDoctor')
        .populate('scanId', 'originalFilename status mimeType createdAt')
        .populate('reportId', 'status patientCanView finalizedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit),
      ExaminationRequest.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      requests: docs,
      total,
      page: parsedPage,
      pages: Math.ceil(total / parsedLimit) || 1,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get a single examination request by ID (strict role + owner check).
 * GET /api/v1/examination-requests/:id
 */
export async function getExaminationRequest(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid examination request ID format.' });
    }

    const request = await ExaminationRequest.findById(req.params.id)
      .populate('patient', 'name email phone gender dateOfBirth')
      .populate('doctor', 'name email department specialization licenseNumber')
      .populate('patientProfile', 'patientId name age gender symptoms medicalHistory')
      .populate('scanId')
      .populate('reportId');

    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    const userId = req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isOwningPatient = req.user.role === 'patient' && request.patient?._id?.toString() === userId;
    const isAssignedDoctor = req.user.role === 'doctor' && request.doctor?._id?.toString() === userId;

    if (!isAdmin && !isOwningPatient && !isAssignedDoctor) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    return res.json({ success: true, request });
  } catch (err) {
    next(err);
  }
}

/**
 * Doctor accepts or rejects an examination request.
 * PATCH /api/v1/examination-requests/:id/respond
 */
export async function respondToRequest(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid examination request ID format.' });
    }

    const { action, doctorNotes } = req.body;
    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'action must be "accept" or "reject".' });
    }

    const request = await ExaminationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    if (request.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the assigned doctor can respond to this request.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(409).json({ success: false, message: `Request is already ${request.status}.` });
    }

    request.status = action === 'accept' ? 'ACCEPTED' : 'REJECTED';
    request.doctorNotes = (doctorNotes || '').trim();
    request.respondedAt = new Date();

    // Ensure patientProfile is canonically linked if patient user exists
    if (action === 'accept' && !request.patientProfile) {
      const patUser = await User.findById(request.patient);
      if (patUser && patUser.role === 'patient') {
        const linked = await ensureLinkedPatientProfile(patUser);
        if (linked) request.patientProfile = linked._id;
      }
    }

    await request.save();

    // If a scan was pre-linked when requesting consultation review, share it on accept
    if (action === 'accept' && request.scanId) {
      const linkedScan = await Scan.findById(request.scanId);
      if (
        linkedScan &&
        request.patientProfile &&
        linkedScan.patientId.toString() === request.patientProfile.toString()
      ) {
        linkedScan.examinationRequestId = request._id;
        linkedScan.sharedWithDoctor = req.user._id;
        linkedScan.visibility = 'shared_with_doctor';
        await linkedScan.save();
      }
    }

    // On accept: assign doctor ONLY if the patient chart has no assignedDoctor yet.
    // Never silently transfer a patient away from another doctor; consultation authorization
    // is preserved via the ACCEPTED ExaminationRequest itself.
    if (action === 'accept' && request.patientProfile) {
      const patientDoc = await Patient.findById(request.patientProfile);
      if (patientDoc && !patientDoc.assignedDoctor) {
        patientDoc.assignedDoctor = req.user._id;
        await patientDoc.save();
        await AuditLog.create({
          actor: req.user._id,
          actorName: req.user.name,
          actorRole: req.user.role,
          action: 'PATIENT_DOCTOR_ASSIGNED',
          category: 'PATIENT',
          targetModel: 'Patient',
          targetId: patientDoc._id,
          details: { requestId: request._id, doctorId: req.user._id },
        });
      }
    }

    const notificationType = action === 'accept' ? 'REQUEST_ACCEPTED' : 'REQUEST_REJECTED';
    const notificationTitle = action === 'accept' ? 'Examination Request Accepted' : 'Examination Request Rejected';
    const notificationMessage =
      action === 'accept'
        ? `Dr. ${req.user.name} has accepted your examination request. You can now upload or attach a chest X-ray.`
        : `Dr. ${req.user.name} has declined your examination request.${doctorNotes ? ' Note: ' + doctorNotes : ''}`;

    await createNotification({
      recipient: request.patient,
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      link: `/patient/my-requests`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: `EXAMINATION_REQUEST_${request.status}`,
      category: 'EXAMINATION',
      targetModel: 'ExaminationRequest',
      targetId: request._id,
      details: { patientProfile: request.patientProfile },
    });

    const populated = await ExaminationRequest.findById(request._id)
      .populate('patient', 'name email')
      .populate('doctor', 'name email department')
      .populate('patientProfile', 'patientId name assignedDoctor');

    return res.json({ success: true, request: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * Patient attaches one of their own existing authorized scans to an ACCEPTED request.
 * PATCH /api/v1/examination-requests/:id/attach-scan
 */
export async function attachExistingScan(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid examination request ID format.' });
    }
    const { scanId } = req.body;
    if (!scanId || !isValidObjectId(scanId)) {
      return res.status(400).json({ success: false, message: 'A valid scanId is required.' });
    }

    const request = await ExaminationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    if (request.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only attach studies to your own request.' });
    }

    if (request.status !== 'ACCEPTED') {
      return res.status(409).json({ success: false, message: 'Studies can only be attached to an ACCEPTED consultation request.' });
    }

    const patientProfileId = req.user.patientProfileId?._id?.toString() || req.user.patientProfileId?.toString();
    const scan = await Scan.findById(scanId);
    if (!scan) {
      return res.status(404).json({ success: false, message: 'Scan not found.' });
    }

    if (!patientProfileId || scan.patientId.toString() !== patientProfileId) {
      return res.status(403).json({ success: false, message: 'You can only attach your own chest X-ray studies.' });
    }

    scan.examinationRequestId = request._id;
    scan.sharedWithDoctor = request.doctor;
    scan.visibility = 'shared_with_doctor';
    await scan.save();

    request.scanId = scan._id;
    await request.save();

    await createNotification({
      recipient: request.doctor,
      type: 'SCAN_UPLOADED',
      title: 'Existing Chest X-Ray Shared for Consultation',
      message: `${req.user.name} shared study "${scan.originalFilename}" with your accepted consultation.`,
      link: request.patientProfile ? `/doctor/patients/${request.patientProfile}/scans/${scan._id}` : `/scans/${scan._id}`,
      relatedId: scan._id,
      relatedModel: 'Scan',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'SCAN_SHARED_TO_CONSULTATION',
      category: 'SCAN',
      targetModel: 'Scan',
      targetId: scan._id,
      details: { requestId: request._id, doctorId: request.doctor },
    });

    const populated = await ExaminationRequest.findById(request._id)
      .populate('doctor', 'name email department')
      .populate('patientProfile', 'patientId name')
      .populate('scanId', 'originalFilename status createdAt');

    return res.json({ success: true, request: populated, scan: scan.toJSON() });
  } catch (err) {
    next(err);
  }
}

/**
 * Doctor marks an examination as completed.
 * PATCH /api/v1/examination-requests/:id/complete
 */
export async function completeExamination(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid examination request ID format.' });
    }

    const request = await ExaminationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    if (request.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (request.status !== 'ACCEPTED') {
      return res.status(409).json({ success: false, message: 'Only accepted requests can be completed.' });
    }

    request.status = 'COMPLETED';
    request.completedAt = new Date();
    await request.save();

    await createNotification({
      recipient: request.patient,
      type: 'REPORT_AVAILABLE',
      title: 'Examination Completed',
      message: `Dr. ${req.user.name} has marked your examination complete.`,
      link: `/patient/my-results`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'EXAMINATION_REQUEST_COMPLETED',
      category: 'EXAMINATION',
      targetModel: 'ExaminationRequest',
      targetId: request._id,
    });

    return res.json({ success: true, message: 'Examination marked as completed.', request });
  } catch (err) {
    next(err);
  }
}
