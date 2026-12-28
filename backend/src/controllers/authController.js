import User from '../models/User.js';
import Patient from '../models/Patient.js';
import AuditLog from '../models/AuditLog.js';
import { generateToken } from '../utils/token.js';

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

    // Support role if provided, otherwise default to patient
    const validRoles = ['patient', 'doctor', 'admin'];
    const userRole = validRoles.includes(role) ? role : 'patient';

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

    // If patient: auto-create a linked Patient profile record
    if (userRole === 'patient') {
      let patientId;
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = `PAT-${Math.floor(100000 + Math.random() * 900000)}`;
        const exists = await Patient.findOne({ patientId: candidate });
        if (!exists) {
          patientId = candidate;
          break;
        }
      }
      if (!patientId) patientId = `PAT-${Date.now().toString().slice(-6)}`;

      const patientGender = ['Male', 'Female', 'Other'].includes(userData.gender)
        ? userData.gender
        : 'Other';

      const patientProfile = await Patient.create({
        patientId,
        name: user.name,
        age: userData.dateOfBirth
          ? Math.max(0, Math.floor((Date.now() - new Date(userData.dateOfBirth)) / (365.25 * 24 * 60 * 60 * 1000)))
          : 0,
        gender: patientGender,
        contact: {
          email: user.email,
          phone: userData.phone || '',
        },
        status: 'Outpatient',
        smokingStatus: 'Never',
      });

      user.patientProfileId = patientProfile._id;
      await user.save();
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

    // Sync name to patient profile if patient
    if (user.role === 'patient' && user.patientProfileId && name) {
      await Patient.findByIdAndUpdate(user.patientProfileId, { name: user.name });
    }

    res.status(200).json({ success: true, user: user.toJSON() });
  } catch (error) {
    next(error);
  }
}

/**
 * Seed initial system users (Doctor, Admin, Patient) for testing/demo.
 * POST /api/v1/auth/seed
 */
export async function seedUsers(req, res, next) {
  try {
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
      if (!user) {
        user = await User.create(acc);
        // Create patient profile for patient user
        if (acc.role === 'patient') {
          const count = await Patient.countDocuments();
          const patientProfile = await Patient.create({
            patientId: `PAT-${2000 + count + 1}`,
            name: acc.name,
            age: 35,
            gender: acc.gender || 'Male',
            contact: { email: acc.email, phone: acc.phone || '' },
            status: 'Outpatient',
            smokingStatus: 'Never',
          });
          await User.findByIdAndUpdate(user._id, { patientProfileId: patientProfile._id });
        }
        results.push({ email: user.email, role: user.role, status: 'created' });
      } else {
        results.push({ email: user.email, role: user.role, status: 'already_exists' });
      }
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
 * Helper to ensure default demo users exist on DB startup.
 */
export async function ensureDefaultUsers() {
  try {
    const count = await User.countDocuments();
    if (count === 0) {
      console.log('No users found in database. Seeding default demo accounts...');
      await User.create([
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
          gender: 'Male',
        },
      ]);
      console.log('Default accounts created: doctor@hospital.com, admin@hospital.com, patient@hospital.com');
    }
  } catch (err) {
    console.error('Error during default user initialization:', err.message);
  }
}
