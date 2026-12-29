import Report from '../models/Report.js';
import ExaminationRequest from '../models/ExaminationRequest.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import { canUserAccessPatient, canUserAccessScan, isValidObjectId } from '../utils/accessControl.js';

async function notifyPatientReportAvailable(patientDoc, doctorUser, report) {
  let patientUserId = patientDoc.userId;
  if (!patientUserId) {
    const linkedUser = await User.findOne({ patientProfileId: patientDoc._id, role: 'patient' }).select('_id');
    patientUserId = linkedUser?._id || null;
  }
  if (patientUserId) {
    await Notification.create({
      recipient: patientUserId,
      type: 'REPORT_AVAILABLE',
      title: 'Diagnostic Report Available',
      message: `A diagnostic report has been released by Dr. ${doctorUser.name}.`,
      link: `/patient/my-results`,
      relatedId: report._id,
      relatedModel: 'Report',
    }).catch(() => {});
  }
}

/**
 * POST /api/v1/reports
 * Doctor creates a new report (draft or finalized).
 */
export async function createReport(req, res, next) {
  try {
    const {
      patientId,
      scanId,
      examinationRequestId,
      clinicalFindings,
      impression,
      recommendations,
      additionalNotes,
      status = 'DRAFT',
      patientCanView = false,
    } = req.body;

    if (!patientId || !isValidObjectId(patientId)) {
      return res.status(400).json({ success: false, message: 'A valid patientId is required.' });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const authorizedForPatient = await canUserAccessPatient(req.user, patient);
    if (!authorizedForPatient) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to author a report for this patient.',
      });
    }

    // Validate linked scan belongs to the same patient and doctor can access it
    let validatedScan = null;
    if (scanId) {
      if (!isValidObjectId(scanId)) {
        return res.status(400).json({ success: false, message: 'Invalid scanId format.' });
      }
      validatedScan = await Scan.findById(scanId);
      if (!validatedScan) {
        return res.status(404).json({ success: false, message: 'Selected radiograph scan not found.' });
      }
      if (validatedScan.patientId.toString() !== patient._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Selected scan does not belong to the selected patient.',
        });
      }
      const authorizedForScan = await canUserAccessScan(req.user, validatedScan);
      if (!authorizedForScan) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to reference this radiograph study.',
        });
      }
    }

    // Validate linked examinationRequest if provided
    let validatedRequest = null;
    if (examinationRequestId) {
      if (!isValidObjectId(examinationRequestId)) {
        return res.status(400).json({ success: false, message: 'Invalid examinationRequestId format.' });
      }
      validatedRequest = await ExaminationRequest.findById(examinationRequestId);
      if (!validatedRequest) {
        return res.status(404).json({ success: false, message: 'Examination request not found.' });
      }
      if (validatedRequest.doctor.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Unauthorized examination request.' });
      }
      if (validatedRequest.patientProfile && validatedRequest.patientProfile.toString() !== patient._id.toString()) {
        return res.status(400).json({ success: false, message: 'Examination request does not match selected patient.' });
      }
    }

    const finalStatus = status === 'FINALIZED' ? 'FINALIZED' : 'DRAFT';
    // Draft reports can never be visible to patients; finalized reports respect explicit patientCanView
    const canView = finalStatus === 'FINALIZED' ? Boolean(patientCanView) : false;

    const reportData = {
      patient: patient._id,
      doctor: req.user._id,
      scan: validatedScan?._id || null,
      examinationRequest: validatedRequest?._id || null,
      clinicalFindings: clinicalFindings || '',
      impression: impression || '',
      recommendations: recommendations || '',
      additionalNotes: additionalNotes || '',
      status: finalStatus,
      patientCanView: canView,
      finalizedAt: finalStatus === 'FINALIZED' ? new Date() : null,
    };

    const report = await Report.create(reportData);

    if (validatedRequest) {
      validatedRequest.reportId = report._id;
      await validatedRequest.save();
    }

    if (finalStatus === 'FINALIZED' && canView) {
      await notifyPatientReportAvailable(patient, req.user, report);
    }

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: finalStatus === 'FINALIZED' ? 'REPORT_FINALIZED' : 'REPORT_CREATED',
      category: 'REPORT',
      targetModel: 'Report',
      targetId: report._id,
      details: { patientId: patient._id, scanId: validatedScan?._id || null, patientCanView: canView },
    });

    const populated = await Report.findById(report._id)
      .populate('patient', 'name patientId age gender')
      .populate('doctor', 'name department')
      .populate('scan', 'originalFilename status createdAt');

    return res.status(201).json({ success: true, report: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports
 * List reports strictly scoped by role and ownership.
 */
export async function listReports(req, res, next) {
  try {
    const { page = 1, limit = 20, status, patientId, scanId } = req.query;
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (parsedPage - 1) * parsedLimit;
    const filter = {};

    if (scanId) {
      if (!isValidObjectId(scanId)) {
        return res.status(400).json({ success: false, message: 'Invalid scanId filter.' });
      }
      filter.scan = scanId;
    }

    if (req.user.role === 'doctor') {
      filter.doctor = req.user._id;
      if (status) filter.status = status;
      if (patientId) {
        if (!isValidObjectId(patientId)) {
          return res.status(400).json({ success: false, message: 'Invalid patientId filter.' });
        }
        filter.patient = patientId;
      }
    } else if (req.user.role === 'patient') {
      const profileId = req.user.patientProfileId?._id || req.user.patientProfileId;
      if (!profileId) {
        return res.json({ success: true, reports: [], total: 0, page: 1, pages: 0 });
      }
      filter.patient = profileId;
      filter.patientCanView = true;
      filter.status = 'FINALIZED';
    } else if (req.user.role === 'admin') {
      if (status) filter.status = status;
      if (patientId) {
        if (!isValidObjectId(patientId)) {
          return res.status(400).json({ success: false, message: 'Invalid patientId filter.' });
        }
        filter.patient = patientId;
      }
    } else {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate('patient', 'name patientId age gender')
        .populate('doctor', 'name department')
        .populate('scan', 'originalFilename status createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      reports,
      total,
      page: parsedPage,
      pages: Math.ceil(total / parsedLimit) || 1,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/:id
 * Get single report with strict role + ownership access control.
 */
export async function getReport(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID format.' });
    }

    const report = await Report.findById(req.params.id)
      .populate('patient', 'name patientId age gender symptoms medicalHistory')
      .populate('doctor', 'name department licenseNumber')
      .populate('scan', 'originalFilename status mimeType createdAt')
      .populate('examinationRequest');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (req.user.role === 'patient') {
      const profileId = req.user.patientProfileId?._id?.toString() || req.user.patientProfileId?.toString();
      const ownsReport = Boolean(profileId && report.patient?._id?.toString() === profileId);
      if (!ownsReport || !report.patientCanView || report.status !== 'FINALIZED') {
        return res.status(403).json({ success: false, message: 'You do not have access to this report.' });
      }
    } else if (req.user.role === 'doctor') {
      if (report.doctor?._id?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    return res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/reports/:id
 * Update a DRAFT report (authoring doctor only).
 */
export async function updateReport(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID format.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (report.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (report.status === 'FINALIZED') {
      return res.status(409).json({ success: false, message: 'Finalized reports cannot be edited.' });
    }

    const { scanId, clinicalFindings, impression, recommendations, additionalNotes } = req.body;

    if (scanId !== undefined) {
      if (scanId === null || scanId === '') {
        report.scan = null;
      } else {
        if (!isValidObjectId(scanId)) {
          return res.status(400).json({ success: false, message: 'Invalid scanId format.' });
        }
        const scanDoc = await Scan.findById(scanId);
        if (!scanDoc) {
          return res.status(404).json({ success: false, message: 'Selected scan not found.' });
        }
        if (scanDoc.patientId.toString() !== report.patient.toString()) {
          return res.status(400).json({ success: false, message: 'Selected scan does not belong to this patient.' });
        }
        const allowedScan = await canUserAccessScan(req.user, scanDoc);
        if (!allowedScan) {
          return res.status(403).json({ success: false, message: 'Unauthorized scan reference.' });
        }
        report.scan = scanDoc._id;
      }
    }

    if (clinicalFindings !== undefined) report.clinicalFindings = clinicalFindings;
    if (impression !== undefined) report.impression = impression;
    if (recommendations !== undefined) report.recommendations = recommendations;
    if (additionalNotes !== undefined) report.additionalNotes = additionalNotes;
    // Drafts are never patient-visible
    report.patientCanView = false;

    await report.save();

    const populated = await Report.findById(report._id)
      .populate('patient', 'name patientId age gender')
      .populate('doctor', 'name department')
      .populate('scan', 'originalFilename status createdAt');

    return res.json({ success: true, report: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/reports/:id/finalize
 * Authoring doctor finalizes a report. Visibility defaults to false unless explicitly released.
 */
export async function finalizeReport(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID format.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (report.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the authoring doctor can finalize this report.' });
    }

    if (report.status === 'FINALIZED') {
      return res.status(409).json({ success: false, message: 'Report is already finalized.' });
    }

    // Require explicit patientCanView flag; never force true
    const shouldRelease = Boolean(req.body?.patientCanView);
    report.status = 'FINALIZED';
    report.finalizedAt = new Date();
    report.patientCanView = shouldRelease;
    await report.save();

    if (shouldRelease) {
      const patientDoc = await Patient.findById(report.patient);
      if (patientDoc) {
        await notifyPatientReportAvailable(patientDoc, req.user, report);
      }
    }

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'REPORT_FINALIZED',
      category: 'REPORT',
      targetModel: 'Report',
      targetId: report._id,
      details: { patientId: report.patient, patientCanView: shouldRelease },
    });

    const populated = await Report.findById(report._id)
      .populate('patient', 'name patientId age gender')
      .populate('doctor', 'name department')
      .populate('scan', 'originalFilename status createdAt');

    return res.json({
      success: true,
      message: shouldRelease
        ? 'Report finalized and released to patient.'
        : 'Report finalized (kept private to clinical chart).',
      report: populated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/reports/:id/release
 * Explicitly releases an already-finalized report to the patient.
 */
export async function releaseReport(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID format.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (report.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the authoring doctor can release this report.' });
    }

    if (report.status !== 'FINALIZED') {
      return res.status(409).json({ success: false, message: 'Only finalized reports can be released to patients.' });
    }

    if (report.patientCanView) {
      return res.json({ success: true, message: 'Report is already visible to the patient.', report });
    }

    report.patientCanView = true;
    await report.save();

    const patientDoc = await Patient.findById(report.patient);
    if (patientDoc) {
      await notifyPatientReportAvailable(patientDoc, req.user, report);
    }

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'REPORT_RELEASED_TO_PATIENT',
      category: 'REPORT',
      targetModel: 'Report',
      targetId: report._id,
      details: { patientId: report.patient },
    });

    return res.json({ success: true, message: 'Report released to patient.', report });
  } catch (err) {
    next(err);
  }
}
