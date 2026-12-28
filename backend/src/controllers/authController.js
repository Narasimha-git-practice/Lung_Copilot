import User from '../models/User.js';
import Patient from '../models/Patient.js';
import AuditLog from '../models/AuditLog.js';
import AppSettings from '../models/AppSettings.js';
import config from '../config/index.js';
import { generateToken } from '../utils/token.js';
import { ensureLinkedPatientProfile } from '../utils/patientIdentity.js';

/**
 * Register a new user (patient or medical staff).
 * POST /api/v1/auth/register
 */
export async function register(req, res, next) {
  try {
    const {
      name, email, password, role,
      // Doctor fields
      department, licenseNumber, specialization,
      // Patient fields
      phone, gender, dateOfBirth, address,
    } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      const error = new Error('An account with this email address already exists.');
      error.statusCode = 400;
      return next(error);
    }

    const validRoles = ['patient', 'doctor', 'admin'];
    const userRole = validRoles.includes(role) ? role : 'patient';

    if (userRole === 'patient') {
      const settings = await AppSettings.findOne({ key: 'global' }).lean();
      if (settings && settings.allowPatientSelfRegistration === false) {
        const error = new Error('Patient self-registration is currently disabled by administrator settings.');
        error.statusCode = 403;
        return next(error);
      }
    }

    const userData = {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: userRole,
    };

    if (userRole === 'doctor') {
      userData.department = department || '';
      userData.licenseNumber = licenseNumber || '';
      userData.specialization = specialization || '';
    }

    if (userRole === 'patient') {
      userData.phone = phone || '';
      userData.gender = gender || '';
      userData.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
      userData.address = address || '';
    }

    const user = await User.create(userData);

    // If patient: atomically create and canonically link Patient profile record
    if (userRole === 'patient') {
      await ensureLinkedPatientProfile(user, {
        gender: userData.gender,
        phone: userData.phone,
        address: userData.address,
      });
    }

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorName: user.name,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      category: 'AUTH',
      targetModel: 'User',
      targetId: user._id,
    }).catch(() => {});

    const token = generateToken({
      id: user._id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Login existing user.
 * POST /api/v1/auth/login
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      const error = new Error('Invalid email or password.');
      error.statusCode = 401;
      return next(error);
    }

    if (!user.isActive) {
      const error = new Error('User account is deactivated. Please contact an administrator.');
      error.statusCode = 403;
      return next(error);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error('Invalid email or password.');
      error.statusCode = 401;
      return next(error);
    }

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorName: user.name,
      actorRole: user.role,
      action: 'USER_LOGIN',
      category: 'AUTH',
      targetModel: 'User',
      targetId: user._id,
    }).catch(() => {});

    const token = generateToken({
      id: user._id,
      email: user.email,
      role: user.role,
    });

    res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get current logged in user profile.
 * GET /api/v1/auth/me
 */
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('patientProfileId', 'patientId status scanCount');
    res.status(200).json({
      success: true,
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Public clinical portal auth settings (self-registration & demo seed availability).
 * GET /api/v1/auth/config
 */
export async function getAuthConfig(req, res, next) {
  try {
    const settings = await AppSettings.findOne({ key: 'global' }).lean();
    res.json({
      success: true,
      facilityName: settings?.facilityName || 'Lung Co-Pilot Clinical Center',
      allowPatientSelfRegistration: settings ? settings.allowPatientSelfRegistration : true,
      demoModeEnabled: config.isDemoAuthEnabled,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get list of doctors (available for patient to browse).
 * GET /api/v1/auth/doctors
 */
export async function listAvailableDoctors(req, res, next) {
  try {
    const { search, department } = req.query;
    const filter = { role: 'doctor', isActive: true };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } },
        { specialization: { $regex: search, $options: 'i' } },
      ];
    }
    if (department) filter.department = { $regex: department, $options: 'i' };

    const doctors = await User.find(filter)
      .select('name email department specialization licenseNumber isActive createdAt')
      .sort({ name: 1 })
      .limit(50)
      .lean();

    res.status(200).json({ success: true, doctors });
  } catch (error) {
    next(error);
  }
}

/**
 * Update current user's own profile.
 * PUT /api/v1/auth/profile
 */
export async function updateProfile(req, res, next) {
  try {
    const { name, phone, address, gender, dateOfBirth, department, specialization } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (gender !== undefined) user.gender = gender;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    if (department !== undefined) user.department = department;
    if (specialization !== undefined) user.specialization = specialization;

    await user.save();

    // Sync demographic fields to linked patient profile if patient
    if (user.role === 'patient' && user.patientProfileId) {
      const profileUpdate = {};
      if (name) profileUpdate.name = user.name;
      if (phone !== undefined) profileUpdate['contact.phone'] = user.phone;
      if (address !== undefined) profileUpdate['contact.address'] = user.address;
      if (gender && ['Male', 'Female', 'Other'].includes(gender)) profileUpdate.gender = gender;
      if (dateOfBirth !== undefined && user.dateOfBirth) {
        profileUpdate.age = Math.max(
          0,
          Math.floor((Date.now() - new Date(user.dateOfBirth)) / (365.25 * 24 * 60 * 60 * 1000))
        );
      }
      if (Object.keys(profileUpdate).length > 0) {
        await Patient.findByIdAndUpdate(user.patientProfileId, { $set: profileUpdate });
      }
    }

    const updatedUser = await User.findById(user._id).populate('patientProfileId', 'patientId status scanCount');
    res.status(200).json({ success: true, user: updatedUser.toJSON() });
  } catch (error) {
    next(error);
  }
}

/**
 * Seed initial system users (Doctor, Admin, Patient) for testing/demo (dev/test only).
 * POST /api/v1/auth/seed
 */
export async function seedUsers(req, res, next) {
  try {
    if (config.env === 'production') {
      return res.status(403).json({
        success: false,
        message: 'Demo account seeding is disabled in production.',
      });
    }

    const defaultAccounts = [
      {
        name: 'Dr. Jane Smith, MD',
        email: 'doctor@hospital.com',
        password: 'Doctor@123',
        role: 'doctor',
        department: 'Pulmonology',
        licenseNumber: 'MD-84729',
        specialization: 'Pulmonary Medicine',
      },
      {
        name: 'System Administrator',
        email: 'admin@hospital.com',
        password: 'Admin@123',
        role: 'admin',
        department: 'Clinical Informatics',
        licenseNumber: 'ADM-00001',
      },
      {
        name: 'Demo Patient',
        email: 'patient@hospital.com',
        password: 'Patient@123',
        role: 'patient',
        phone: '+1 (555) 000-0001',
        gender: 'Male',
      },
    ];

    const results = [];
    for (const acc of defaultAccounts) {
      let user = await User.findOne({ email: acc.email });
      let status = 'already_exists';
      if (!user) {
        user = await User.create(acc);
        status = 'created';
      }
      if (user.role === 'patient') {
        await ensureLinkedPatientProfile(user, {
          age: 35,
          gender: acc.gender || 'Male',
          phone: acc.phone || '',
        });
      }
      results.push({ email: user.email, role: user.role, status });
    }

    res.status(200).json({
      success: true,
      message: 'Default user accounts verified',
      accounts: results,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Helper to ensure default demo users exist when explicitly invoked (dev/test only).
 */
export async function ensureDefaultUsers() {
  try {
    if (config.env === 'production') return;
    const defaults = [
      {
        name: 'Dr. Jane Smith, MD',
        email: 'doctor@hospital.com',
        password: 'Doctor@123',
        role: 'doctor',
        department: 'Pulmonology',
        licenseNumber: 'MD-84729',
        specialization: 'Pulmonary Medicine',
      },
      {
        name: 'System Administrator',
        email: 'admin@hospital.com',
        password: 'Admin@123',
        role: 'admin',
        department: 'Clinical Informatics',
        licenseNumber: 'ADM-00001',
      },
      {
        name: 'Demo Patient',
        email: 'patient@hospital.com',
        password: 'Patient@123',
        role: 'patient',
        phone: '+1 (555) 000-0001',
        gender: 'Male',
      },
    ];

    for (const acc of defaults) {
      let user = await User.findOne({ email: acc.email });
      if (!user) {
        user = await User.create(acc);
      }
      if (user.role === 'patient') {
        await ensureLinkedPatientProfile(user, { age: 35, gender: 'Male', phone: acc.phone || '' });
      }
    }
  } catch (err) {
    console.error('Error during default user initialization:', err.message);
  }
}
