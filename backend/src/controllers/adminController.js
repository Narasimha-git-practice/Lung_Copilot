import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import ExaminationRequest from '../models/ExaminationRequest.js';
import AuditLog from '../models/AuditLog.js';
import Report from '../models/Report.js';
import AppSettings from '../models/AppSettings.js';
import { getProviderConfiguration } from '../services/aiClient.js';
import { auditPatientIdentityLinks, ensureLinkedPatientProfile } from '../utils/patientIdentity.js';
import { isValidObjectId } from '../utils/accessControl.js';

/**
 * GET /api/v1/admin/dashboard
 * Returns aggregated stats for the admin dashboard.
 */
export async function getAdminDashboard(req, res, next) {
  try {
    const [
      totalDoctors,
      activeDoctors,
      totalPatients,
      totalScans,
      pendingRequests,
      completedExaminations,
      criticalPatients,
      recentAuditLogs,
      totalReports,
    ] = await Promise.all([
      User.countDocuments({ role: 'doctor' }),
      User.countDocuments({ role: 'doctor', isActive: true }),
      User.countDocuments({ role: 'patient' }),
      Scan.countDocuments(),
      ExaminationRequest.countDocuments({ status: 'PENDING' }),
      ExaminationRequest.countDocuments({ status: 'COMPLETED' }),
      Patient.countDocuments({ status: 'Critical' }),
      AuditLog.find().sort({ createdAt: -1 }).limit(10).populate('actor', 'name role').lean(),
      Report.countDocuments(),
    ]);

    return res.json({
      success: true,
      stats: {
        totalDoctors,
        activeDoctors,
        totalPatients,
        totalScans,
        pendingRequests,
        completedExaminations,
        criticalCases: criticalPatients,
        totalReports,
      },
      recentActivity: recentAuditLogs,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/doctors
 * List all doctors (admin only).
 */
export async function listDoctors(req, res, next) {
  try {
    const { page = 1, limit = 20, search, isActive } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const filter = { role: 'doctor' };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } },
        { licenseNumber: { $regex: search, $options: 'i' } },
      ];
    }
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }

    const [doctors, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit, 10)).lean(),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      doctors,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/admin/doctors
 * Create a new doctor account (admin only).
 */
export async function createDoctor(req, res, next) {
  try {
    const { name, email, password, role, department, licenseNumber, specialization } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const userRole = 'doctor';

    const doctor = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: userRole,
      department: department || '',
      licenseNumber: licenseNumber || '',
      specialization: specialization || '',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'DOCTOR_ACCOUNT_CREATED',
      category: 'USER',
      targetModel: 'User',
      targetId: doctor._id,
      details: { email: doctor.email, role: doctor.role },
    });

    return res.status(201).json({ success: true, doctor: doctor.toJSON() });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/admin/doctors/:id
 * Update doctor account (admin only).
 */
export async function updateDoctor(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID format.' });
    }
    const { name, email, department, licenseNumber, specialization, isActive } = req.body;

    const doctor = await User.findOne({ _id: req.params.id, role: 'doctor' });
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    if (name !== undefined) doctor.name = name.trim();
    if (email !== undefined) {
      const existing = await User.findOne({ email: email.toLowerCase(), _id: { $ne: doctor._id } });
      if (existing) return res.status(409).json({ success: false, message: 'Email already in use.' });
      doctor.email = email.toLowerCase().trim();
    }
    if (department !== undefined) doctor.department = department;
    if (licenseNumber !== undefined) doctor.licenseNumber = licenseNumber;
    if (specialization !== undefined) doctor.specialization = specialization;
    if (isActive !== undefined) doctor.isActive = Boolean(isActive);

    await doctor.save();

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'DOCTOR_ACCOUNT_UPDATED',
      category: 'USER',
      targetModel: 'User',
      targetId: doctor._id,
    });

    return res.json({ success: true, doctor: doctor.toJSON() });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/doctors/:id/toggle-status
 * Activate / deactivate a doctor account.
 */
export async function toggleDoctorStatus(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID format.' });
    }
    const doctor = await User.findOne({ _id: req.params.id, role: 'doctor' });
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    doctor.isActive = !doctor.isActive;
    await doctor.save();

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: doctor.isActive ? 'DOCTOR_ACTIVATED' : 'DOCTOR_DEACTIVATED',
      category: 'USER',
      targetModel: 'User',
      targetId: doctor._id,
    });

    return res.json({ success: true, isActive: doctor.isActive, doctor: doctor.toJSON() });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/patients
 * List all patient accounts (admin only).
 */
export async function listPatientUsers(req, res, next) {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const filter = { role: 'patient' };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const [patients, total] = await Promise.all([
      User.find(filter)
        .populate('patientProfileId', 'patientId status scanCount')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      patients,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/audit-logs
 * List audit logs (admin only).
 */
export async function listAuditLogs(req, res, next) {
  try {
    const { page = 1, limit = 50, category, search } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const filter = {};

    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { action: { $regex: search, $options: 'i' } },
        { actorName: { $regex: search, $options: 'i' } },
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name role email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      logs,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/settings
 * Returns persisted clinical settings plus read-only server configuration.
 */
export async function getAdminSettings(req, res, next) {
  try {
    let settings = await AppSettings.findOne({ key: 'global' }).lean();
    if (!settings) {
      const created = await AppSettings.create({ key: 'global' });
      settings = created.toJSON();
    }

    const aiStatus = getProviderConfiguration();
    return res.json({
      success: true,
      settings: {
        facilityName: settings.facilityName,
        departmentName: settings.departmentName,
        allowPatientSelfRegistration: settings.allowPatientSelfRegistration,
        requirePhysicianApprovalForReports: settings.requirePhysicianApprovalForReports,
        updatedAt: settings.updatedAt,
      },
      readOnlySystemInfo: {
        maxScanFileSizeMb: 20,
        gridfsBucket: 'xrays',
        densenetConfigured: aiStatus.densenetConfigured,
        gradcamConfigured: aiStatus.gradcamConfigured,
        vqaConfigured: aiStatus.vqaConfigured,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/admin/settings
 * Validates and persists supported administrative settings to MongoDB.
 */
export async function updateAdminSettings(req, res, next) {
  try {
    const {
      facilityName,
      departmentName,
      allowPatientSelfRegistration,
      requirePhysicianApprovalForReports,
    } = req.body;

    if (facilityName !== undefined && (!facilityName.trim() || facilityName.trim().length > 120)) {
      return res.status(400).json({
        success: false,
        message: 'Facility name must be between 1 and 120 characters.',
      });
    }
    if (departmentName !== undefined && (!departmentName.trim() || departmentName.trim().length > 160)) {
      return res.status(400).json({
        success: false,
        message: 'Department name must be between 1 and 160 characters.',
      });
    }

    const update = { updatedBy: req.user._id };
    if (facilityName !== undefined) update.facilityName = facilityName.trim();
    if (departmentName !== undefined) update.departmentName = departmentName.trim();
    if (allowPatientSelfRegistration !== undefined) {
      update.allowPatientSelfRegistration = Boolean(allowPatientSelfRegistration);
    }
    if (requirePhysicianApprovalForReports !== undefined) {
      update.requirePhysicianApprovalForReports = Boolean(requirePhysicianApprovalForReports);
    }

    const settings = await AppSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: update },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'ADMIN_SETTINGS_UPDATED',
      category: 'SYSTEM',
      targetModel: 'AppSettings',
      targetId: settings._id,
      details: update,
    });

    return res.json({
      success: true,
      message: 'Settings persisted successfully.',
      settings: {
        facilityName: settings.facilityName,
        departmentName: settings.departmentName,
        allowPatientSelfRegistration: settings.allowPatientSelfRegistration,
        requirePhysicianApprovalForReports: settings.requirePhysicianApprovalForReports,
        updatedAt: settings.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/identity-audit
 * Dry-run report of orphaned patient users, broken profile links, and ambiguous email matches.
 */
export async function getIdentityAudit(req, res, next) {
  try {
    const report = await auditPatientIdentityLinks();
    return res.json({ success: true, dryRun: true, ...report });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/admin/identity-audit/repair
 * Explicit verified repair for a single patient user (never silently merges charts).
 */
export async function repairIdentityLink(req, res, next) {
  try {
    const { userId, targetPatientId, createNewProfile } = req.body;
    if (!userId || !isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'A valid userId is required.' });
    }

    const user = await User.findById(userId);
    if (!user || user.role !== 'patient') {
      return res.status(404).json({ success: false, message: 'Patient user not found.' });
    }

    let linkedProfile = null;

    if (targetPatientId) {
      if (!isValidObjectId(targetPatientId)) {
        return res.status(400).json({ success: false, message: 'Invalid targetPatientId.' });
      }
      const patientDoc = await Patient.findById(targetPatientId);
      if (!patientDoc) {
        return res.status(404).json({ success: false, message: 'Target Patient chart not found.' });
      }
      if (patientDoc.userId && patientDoc.userId.toString() !== user._id.toString()) {
        return res.status(409).json({
          success: false,
          message: 'Target Patient chart is already linked to a different user.',
        });
      }
      patientDoc.userId = user._id;
      await patientDoc.save();
      user.patientProfileId = patientDoc._id;
      await user.save();
      linkedProfile = patientDoc;
    } else if (createNewProfile) {
      linkedProfile = await ensureLinkedPatientProfile(user);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Specify either an explicit verified targetPatientId or createNewProfile: true.',
      });
    }

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'PATIENT_IDENTITY_REPAIRED',
      category: 'USER',
      targetModel: 'User',
      targetId: user._id,
      details: { patientProfileId: linkedProfile._id, mode: targetPatientId ? 'explicit_link' : 'new_profile' },
    });

    return res.json({
      success: true,
      user: user.toJSON(),
      patientProfile: linkedProfile,
    });
  } catch (err) {
    next(err);
  }
}

