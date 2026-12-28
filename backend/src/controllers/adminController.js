import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import ExaminationRequest from '../models/ExaminationRequest.js';
import AuditLog from '../models/AuditLog.js';
import Report from '../models/Report.js';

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

