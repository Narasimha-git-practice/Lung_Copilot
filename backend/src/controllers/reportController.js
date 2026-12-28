import Report from '../models/Report.js';
import ExaminationRequest from '../models/ExaminationRequest.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';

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

    if (!patientId) {
      return res.status(400).json({ success: false, message: 'patientId is required.' });
    }

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const reportData = {
      patient: patientId,
      doctor: req.user._id,
      scan: scanId || null,
      examinationRequest: examinationRequestId || null,
      clinicalFindings: clinicalFindings || '',
      impression: impression || '',
      recommendations: recommendations || '',
      additionalNotes: additionalNotes || '',
      status: ['DRAFT', 'FINALIZED'].includes(status) ? status : 'DRAFT',
      patientCanView: Boolean(patientCanView),
    };

    if (reportData.status === 'FINALIZED') {
      reportData.finalizedAt = new Date();
    }

    const report = await Report.create(reportData);

    // If finalized and patient can view, notify patient user
    if (reportData.status === 'FINALIZED' && reportData.patientCanView) {
      // Find the patient's user account (linked via email or patientProfile)
      const patientUser = await import('../models/User.js').then(m =>
        m.default.findOne({ patientProfileId: patientId, role: 'patient' })
      );
      if (patientUser) {
        await Notification.create({
          recipient: patientUser._id,
          type: 'REPORT_AVAILABLE',
          title: 'Diagnostic Report Available',
          message: `A new diagnostic report has been prepared by Dr. ${req.user.name}.`,
          link: `/my-results`,
          relatedId: report._id,
          relatedModel: 'Report',
        });
      }
    }

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: reportData.status === 'FINALIZED' ? 'REPORT_FINALIZED' : 'REPORT_CREATED',
      category: 'REPORT',
      targetModel: 'Report',
      targetId: report._id,
    });

    const populated = await Report.findById(report._id)
      .populate('patient', 'name patientId age gender')
      .populate('doctor', 'name department')
      .populate('scan', 'originalFilename status');

    return res.status(201).json({ success: true, report: populated });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports
 * List reports based on role.
 */
export async function listReports(req, res, next) {
  try {
    const { page = 1, limit = 20, status, patientId } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const filter = {};

    if (req.user.role === 'doctor') {
      filter.doctor = req.user._id;
    } else if (req.user.role === 'patient') {
      // Patient can only see reports shared with them
      const User = (await import('../models/User.js')).default;
      const patientUser = await User.findById(req.user._id);
      if (patientUser?.patientProfileId) {
        filter.patient = patientUser.patientProfileId;
        filter.patientCanView = true;
        filter.status = 'FINALIZED';
      } else {
        return res.json({ success: true, reports: [], total: 0, page: 1, pages: 0 });
      }
    }
    // Admin sees all

    if (status && req.user.role !== 'patient') filter.status = status;
    if (patientId && req.user.role !== 'patient') filter.patient = patientId;

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate('patient', 'name patientId age gender')
        .populate('doctor', 'name department')
        .populate('scan', 'originalFilename status createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      reports,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/:id
 * Get single report with access control.
 */
export async function getReport(req, res, next) {
  try {
    const report = await Report.findById(req.params.id)
      .populate('patient', 'name patientId age gender symptoms medicalHistory')
      .populate('doctor', 'name department licenseNumber')
      .populate('scan', 'originalFilename status mimeType createdAt')
      .populate('examinationRequest');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    // Access control
    if (req.user.role === 'patient') {
      if (!report.patientCanView || report.status !== 'FINALIZED') {
        return res.status(403).json({ success: false, message: 'This report is not yet available to you.' });
      }
    } else if (req.user.role === 'doctor') {
      if (report.doctor._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    return res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/reports/:id
 * Update a report (doctor only, only DRAFT reports).
 */
export async function updateReport(req, res, next) {
  try {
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

    const { clinicalFindings, impression, recommendations, additionalNotes, patientCanView } = req.body;

    if (clinicalFindings !== undefined) report.clinicalFindings = clinicalFindings;
    if (impression !== undefined) report.impression = impression;
    if (recommendations !== undefined) report.recommendations = recommendations;
    if (additionalNotes !== undefined) report.additionalNotes = additionalNotes;
    if (patientCanView !== undefined) report.patientCanView = Boolean(patientCanView);

    await report.save();

    return res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/reports/:id/finalize
 * Doctor finalizes a report (doctor only).
 */
export async function finalizeReport(req, res, next) {
  try {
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

    const { patientCanView = true } = req.body;
    report.status = 'FINALIZED';
    report.finalizedAt = new Date();
    report.patientCanView = Boolean(patientCanView);
    await report.save();

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'REPORT_FINALIZED',
      category: 'REPORT',
      targetModel: 'Report',
      targetId: report._id,
    });

    return res.json({ success: true, message: 'Report finalized.', report });
  } catch (err) {
    next(err);
  }
}

