import ExaminationRequest from '../models/ExaminationRequest.js';
import Notification from '../models/Notification.js';
import Patient from '../models/Patient.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';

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
    const { doctorId, reason } = req.body;

    if (!doctorId) {
      return res.status(400).json({ success: false, message: 'doctorId is required.' });
    }
    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({ success: false, message: 'Please provide a reason (at least 10 characters).' });
    }

    // Verify doctor exists and is active
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor' || !doctor.isActive) {
      return res.status(404).json({ success: false, message: 'Doctor not found or not available.' });
    }

    // Prevent duplicate PENDING requests to same doctor
    const existing = await ExaminationRequest.findOne({
      patient: req.user._id,
      doctor: doctorId,
      status: 'PENDING',
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending request with this doctor.',
      });
    }

    // Find or link patient profile
    const patientProfile = await Patient.findOne({
      'contact.email': req.user.email,
    });

    const request = await ExaminationRequest.create({
      patient: req.user._id,
      doctor: doctorId,
      patientProfile: patientProfile?._id || null,
      reason: reason.trim(),
      status: 'PENDING',
    });

    // Notify doctor
    await createNotification({
      recipient: doctorId,
      type: 'EXAMINATION_REQUEST',
      title: 'New Examination Request',
      message: `${req.user.name} has sent you an examination request.`,
      link: `/doctor/patient-requests`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    // Audit
    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'EXAMINATION_REQUEST_CREATED',
      category: 'EXAMINATION',
      targetModel: 'ExaminationRequest',
      targetId: request._id,
      details: { doctorId, reason: reason.trim().substring(0, 100) },
    });

    const populated = await ExaminationRequest.findById(request._id)
      .populate('doctor', 'name email department specialization')
      .populate('patient', 'name email role');

    return res.status(201).json({ success: true, request: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * Patient: list own examination requests
 * Doctor: list requests assigned to them
 * Admin: list all requests
 * GET /api/v1/examination-requests
 */
export async function listExaminationRequests(req, res, next) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const filter = {};

    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'doctor') {
      filter.doctor = req.user._id;
    }
    // Admin sees all

    if (status) filter.status = status;

    const [docs, total] = await Promise.all([
      ExaminationRequest.find(filter)
        .populate('patient', 'name email phone')
        .populate('doctor', 'name email department specialization')
        .populate('patientProfile', 'patientId name age gender symptoms')
        .populate('scanId', 'originalFilename status createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10)),
      ExaminationRequest.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      requests: docs,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get a single examination request by ID
 * GET /api/v1/examination-requests/:id
 */
export async function getExaminationRequest(req, res, next) {
  try {
    const request = await ExaminationRequest.findById(req.params.id)
      .populate('patient', 'name email phone gender dateOfBirth')
      .populate('doctor', 'name email department specialization licenseNumber')
      .populate('patientProfile', 'patientId name age gender symptoms medicalHistory')
      .populate('scanId')
      .populate('reportId');

    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    // Access control
    const userId = req.user._id.toString();
    if (
      req.user.role === 'patient' && request.patient._id.toString() !== userId &&
      req.user.role === 'doctor' && request.doctor._id.toString() !== userId &&
      req.user.role !== 'admin'
    ) {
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
    const { action, doctorNotes } = req.body; // action: 'accept' | 'reject'

    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'action must be "accept" or "reject".' });
    }

    const request = await ExaminationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Examination request not found.' });
    }

    // Only the assigned doctor can respond
    if (request.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the assigned doctor can respond to this request.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(409).json({ success: false, message: `Request is already ${request.status}.` });
    }

    request.status = action === 'accept' ? 'ACCEPTED' : 'REJECTED';
    request.doctorNotes = (doctorNotes || '').trim();
    request.respondedAt = new Date();
    await request.save();

    // If accepted: link patient to doctor in Patient profile
    if (action === 'accept' && request.patientProfile) {
      await Patient.findByIdAndUpdate(request.patientProfile, {
        assignedDoctor: req.user._id,
      });
    }

    // Notify patient
    const notificationType = action === 'accept' ? 'REQUEST_ACCEPTED' : 'REQUEST_REJECTED';
    const notificationTitle = action === 'accept'
      ? 'Examination Request Accepted'
      : 'Examination Request Rejected';
    const notificationMessage = action === 'accept'
      ? `Dr. ${req.user.name} has accepted your examination request.`
      : `Dr. ${req.user.name} has rejected your examination request.${doctorNotes ? ' Note: ' + doctorNotes : ''}`;

    await createNotification({
      recipient: request.patient,
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      link: `/my-requests`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    // Audit
    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: `EXAMINATION_REQUEST_${request.status}`,
      category: 'EXAMINATION',
      targetModel: 'ExaminationRequest',
      targetId: request._id,
    });

    const populated = await ExaminationRequest.findById(request._id)
      .populate('patient', 'name email')
      .populate('doctor', 'name email department');

    return res.json({ success: true, request: populated });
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

    // Notify patient
    await createNotification({
      recipient: request.patient,
      type: 'REPORT_AVAILABLE',
      title: 'Examination Completed',
      message: `Your examination has been completed by Dr. ${req.user.name}. Results are now available.`,
      link: `/my-results`,
      relatedId: request._id,
      relatedModel: 'ExaminationRequest',
    });

    return res.json({ success: true, message: 'Examination marked as completed.', request });
  } catch (err) {
    next(err);
  }
}

