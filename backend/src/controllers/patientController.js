import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import User from '../models/User.js';
import Scan from '../models/Scan.js';
import ExaminationRequest from '../models/ExaminationRequest.js';
import Report from '../models/Report.js';
import AuditLog from '../models/AuditLog.js';
import {
  getAuthorizedPatientIdsForDoctor,
  canUserAccessPatient,
} from '../utils/accessControl.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build base ownership filter for Patient queries by role.
 */
async function getRolePatientScope(user) {
  if (!user) return { _id: null };
  if (user.role === 'admin') return {};
  if (user.role === 'patient') {
    const profileId = user.patientProfileId?._id || user.patientProfileId;
    return profileId ? { _id: profileId } : { _id: null };
  }
  if (user.role === 'doctor') {
    const ids = await getAuthorizedPatientIdsForDoctor(user._id);
    return { _id: { $in: ids } };
  }
  return { _id: null };
}

/**
 * Generate sequential patient ID (e.g. PAT-1001, PAT-1002...)
 */
async function generateNextPatientId() {
  const lastPatient = await Patient.findOne({ patientId: /^PAT-\d+$/ })
    .sort({ createdAt: -1 })
    .select('patientId');

  if (lastPatient && lastPatient.patientId) {
    const numPart = parseInt(lastPatient.patientId.replace('PAT-', ''), 10);
    if (!isNaN(numPart)) {
      return `PAT-${numPart + 1}`;
    }
  }

  const count = await Patient.countDocuments();
  return `PAT-${1000 + count + 1}`;
}

/**
 * List patients with pagination, search, and status filtering.
 * GET /api/v1/patients
 */
export async function listPatients(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const { search, q, status, gender, sortBy = '-createdAt' } = req.query;
    const searchQuery = (search || q || '').trim();

    const scopeFilter = await getRolePatientScope(req.user);
    const conditions = [scopeFilter];

    if (status && status !== 'All') {
      conditions.push({ status });
    }
    if (gender && gender !== 'All') {
      conditions.push({ gender });
    }
    if (searchQuery) {
      const safeRegex = { $regex: escapeRegex(searchQuery), $options: 'i' };
      conditions.push({
        $or: [
          { name: safeRegex },
          { patientId: safeRegex },
          { symptoms: safeRegex },
          { medicalHistory: safeRegex },
        ],
      });
    }

    const filter = conditions.length > 1 ? { $and: conditions } : conditions[0];

    const [rawPatients, total] = await Promise.all([
      Patient.find(filter)
        .populate('assignedDoctor', 'name email department')
        .sort(sortBy)
        .skip(skip)
        .limit(limit)
        .lean(),
      Patient.countDocuments(filter),
    ]);

    // Enrich with real lastScan, real scanCount, and pending tasks for clinical chart summaries
    let patients = rawPatients;
    if (rawPatients.length > 0) {
      const patientObjectIds = rawPatients.map((p) => p._id);
      const scanVisibilityMatch =
        req.user.role === 'doctor'
          ? {
              $or: [
                { uploadedBy: req.user._id },
                { sharedWithDoctor: req.user._id },
                { visibility: { $ne: 'private' } },
              ],
            }
          : {};

      const [scanAgg, acceptedReqs, draftReports] = await Promise.all([
        Scan.aggregate([
          { $match: { patientId: { $in: patientObjectIds }, ...scanVisibilityMatch } },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: '$patientId',
              count: { $sum: 1 },
              lastScanId: { $first: '$_id' },
              lastScanDate: { $first: '$createdAt' },
              lastScanFilename: { $first: '$originalFilename' },
              lastScanStatus: { $first: '$status' },
            },
          },
        ]),
        ExaminationRequest.aggregate([
          {
            $match: {
              patientProfile: { $in: patientObjectIds },
              status: { $in: ['PENDING', 'ACCEPTED'] },
              ...(req.user.role === 'doctor' ? { doctor: req.user._id } : {}),
            },
          },
          { $group: { _id: '$patientProfile', count: { $sum: 1 } } },
        ]),
        Report.aggregate([
          {
            $match: {
              patient: { $in: patientObjectIds },
              status: 'DRAFT',
              ...(req.user.role === 'doctor' ? { doctor: req.user._id } : {}),
            },
          },
          { $group: { _id: '$patient', count: { $sum: 1 } } },
        ]),
      ]);

      const scanMap = new Map(scanAgg.map((s) => [s._id.toString(), s]));
      const reqMap = new Map(acceptedReqs.map((r) => [r._id.toString(), r.count]));
      const draftMap = new Map(draftReports.map((d) => [d._id.toString(), d.count]));

      patients = rawPatients.map((p) => {
        const key = p._id.toString();
        const s = scanMap.get(key);
        const activeRequests = reqMap.get(key) || 0;
        const draftReportsCount = draftMap.get(key) || 0;
        return {
          ...p,
          realScanCount: s?.count || 0,
          lastScan: s
            ? {
                _id: s.lastScanId,
                createdAt: s.lastScanDate,
                originalFilename: s.lastScanFilename,
                status: s.lastScanStatus,
              }
            : null,
          pendingTasks: activeRequests + draftReportsCount,
          activeRequestsCount: activeRequests,
          draftReportsCount,
        };
      });
    }

    const pages = Math.ceil(total / limit) || 1;

    res.status(200).json({
      success: true,
      count: patients.length,
      total,
      page,
      pages,
      patients,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Search patients for quick autocomplete / search-as-you-type.
 * GET /api/v1/patients/search?q=...
 */
export async function searchPatients(req, res, next) {
  try {
    const query = (req.query.q || req.query.query || '').trim();
    if (!query) {
      return res.status(200).json({ success: true, results: [] });
    }

    const scopeFilter = await getRolePatientScope(req.user);
    const safeRegex = { $regex: escapeRegex(query), $options: 'i' };

    const results = await Patient.find({
      $and: [
        scopeFilter,
        {
          $or: [
            { name: safeRegex },
            { patientId: safeRegex },
            { symptoms: safeRegex },
          ],
        },
      ],
    })
      .select('patientId name age gender status symptoms scanCount contact.email')
      .limit(10)
      .lean();

    res.status(200).json({
      success: true,
      count: results.length,
      results,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get patient details by MongoDB ID or Patient ID.
 * GET /api/v1/patients/:id
 */
export async function getPatientById(req, res, next) {
  try {
    const { id } = req.params;

    let patient = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      patient = await Patient.findById(id).populate(
        'assignedDoctor',
        'name email department role'
      );
    }

    if (!patient) {
      patient = await Patient.findOne({ patientId: id.toUpperCase() }).populate(
        'assignedDoctor',
        'name email department role'
      );
    }

    if (!patient) {
      const error = new Error(`Patient record not found for ID: ${id}`);
      error.statusCode = 404;
      return next(error);
    }

    const allowed = await canUserAccessPatient(req.user, patient);
    if (!allowed) {
      const error = new Error('Access denied. You are not authorized to view this patient chart.');
      error.statusCode = 403;
      return next(error);
    }

    res.status(200).json({
      success: true,
      patient,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create a new patient record.
 * POST /api/v1/patients
 */
export async function createPatient(req, res, next) {
  try {
    const {
      name,
      age,
      gender,
      patientId,
      contact,
      symptoms,
      medicalHistory,
      smokingStatus,
      status,
      assignedDoctor,
      notes,
    } = req.body;

    if (!name || name.trim().length === 0) {
      const error = new Error('Patient name is required');
      error.statusCode = 400;
      return next(error);
    }

    if (age === undefined || age === null || isNaN(age) || age < 0) {
      const error = new Error('Valid patient age is required');
      error.statusCode = 400;
      return next(error);
    }

    if (!gender || !['Male', 'Female', 'Other'].includes(gender)) {
      const error = new Error('Valid gender (Male, Female, Other) is required');
      error.statusCode = 400;
      return next(error);
    }

    // Determine unique patient ID
    const assignedId = (patientId && patientId.trim().toUpperCase()) || (await generateNextPatientId());

    // Check duplicate patient ID
    const existingPatient = await Patient.findOne({ patientId: assignedId });
    if (existingPatient) {
      const error = new Error(`Patient ID '${assignedId}' already exists`);
      error.statusCode = 400;
      return next(error);
    }

    // Format list fields
    const parsedSymptoms = Array.isArray(symptoms)
      ? symptoms
      : symptoms ? symptoms.split(',').map((s) => s.trim()).filter(Boolean) : [];

    const parsedHistory = Array.isArray(medicalHistory)
      ? medicalHistory
      : medicalHistory ? medicalHistory.split(',').map((s) => s.trim()).filter(Boolean) : [];

    const patient = await Patient.create({
      patientId: assignedId,
      name: name.trim(),
      age: Number(age),
      gender,
      contact: contact || {},
      symptoms: parsedSymptoms,
      medicalHistory: parsedHistory,
      smokingStatus: smokingStatus || 'Never',
      status: status || 'Outpatient',
      assignedDoctor:
        req.user?.role === 'admin' && assignedDoctor
          ? assignedDoctor
          : req.user?.role === 'doctor'
            ? req.user._id
            : assignedDoctor || null,
      notes: notes || '',
    });

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'PATIENT_CREATED',
      category: 'PATIENT',
      targetModel: 'Patient',
      targetId: patient._id,
      details: { patientId: patient.patientId },
    }).catch(() => {});

    const populatedPatient = await Patient.findById(patient._id).populate(
      'assignedDoctor',
      'name email department'
    );

    res.status(201).json({
      success: true,
      message: 'Patient record created successfully',
      patient: populatedPatient,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update an existing patient record.
 * PUT /api/v1/patients/:id
 */
export async function updatePatient(req, res, next) {
  try {
    const { id } = req.params;

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { patientId: id.toUpperCase() };

    const patient = await Patient.findOne(query);
    if (!patient) {
      const error = new Error(`Patient record not found for ID: ${id}`);
      error.statusCode = 404;
      return next(error);
    }

    const allowed = await canUserAccessPatient(req.user, patient);
    if (!allowed) {
      const error = new Error('Access denied. You are not authorized to update this patient chart.');
      error.statusCode = 403;
      return next(error);
    }

    const {
      name,
      age,
      gender,
      contact,
      symptoms,
      medicalHistory,
      smokingStatus,
      status,
      assignedDoctor,
      notes,
    } = req.body;

    if (name !== undefined) patient.name = name.trim();
    if (age !== undefined) patient.age = Number(age);
    if (gender !== undefined) patient.gender = gender;
    if (contact !== undefined) patient.contact = { ...patient.contact, ...contact };
    if (smokingStatus !== undefined) patient.smokingStatus = smokingStatus;
    if (status !== undefined) patient.status = status;
    // Prevent doctors from silently transferring a patient to/from another doctor
    if (assignedDoctor !== undefined && req.user.role === 'admin') {
      patient.assignedDoctor = assignedDoctor;
    }
    if (notes !== undefined) patient.notes = notes;

    if (symptoms !== undefined) {
      patient.symptoms = Array.isArray(symptoms)
        ? symptoms
        : symptoms.split(',').map((s) => s.trim()).filter(Boolean);
    }

    if (medicalHistory !== undefined) {
      patient.medicalHistory = Array.isArray(medicalHistory)
        ? medicalHistory
        : medicalHistory.split(',').map((s) => s.trim()).filter(Boolean);
    }

    await patient.save();

    const updated = await Patient.findById(patient._id).populate(
      'assignedDoctor',
      'name email department'
    );

    res.status(200).json({
      success: true,
      message: 'Patient record updated successfully',
      patient: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a patient record.
 * DELETE /api/v1/patients/:id
 */
export async function deletePatient(req, res, next) {
  try {
    const { id } = req.params;

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { patientId: id.toUpperCase() };

    const patient = await Patient.findOne(query);
    if (!patient) {
      const error = new Error(`Patient record not found for ID: ${id}`);
      error.statusCode = 404;
      return next(error);
    }

    const allowed = await canUserAccessPatient(req.user, patient);
    if (!allowed) {
      const error = new Error('Access denied. You are not authorized to delete this patient chart.');
      error.statusCode = 403;
      return next(error);
    }

    await Patient.findByIdAndDelete(patient._id);

    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'PATIENT_DELETED',
      category: 'PATIENT',
      targetModel: 'Patient',
      targetId: patient._id,
      details: { patientId: patient.patientId },
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Patient ${patient.patientId} (${patient.name}) removed successfully`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Seed realistic pulmonary demo patients if collection is empty.
 */
export async function ensureDefaultPatients() {
  try {
    const count = await Patient.countDocuments();
    if (count === 0) {
      console.log('No patients found in database. Seeding clinical demo patients...');

      const doctor = await User.findOne({ role: 'doctor' });
      const doctorId = doctor ? doctor._id : null;

      const demoPatients = [
        {
          patientId: 'PAT-1001',
          name: 'Johnathan Miller',
          age: 58,
          gender: 'Male',
          contact: { phone: '+1 (555) 234-5678', email: 'j.miller@example.com' },
          symptoms: ['Productive cough (3 weeks)', 'Progressive exertional dyspnea', 'Low-grade fever'],
          medicalHistory: ['Type 2 Diabetes', 'Hypertension', 'Former heavy smoker (30 pack-years)'],
          smokingStatus: 'Former',
          status: 'Outpatient',
          assignedDoctor: doctorId,
          notes: 'Referral for PA chest radiograph to rule out chronic bronchitis vs pneumonia.',
          scanCount: 0,
        },
        {
          patientId: 'PAT-1002',
          name: 'Elena Rostova',
          age: 42,
          gender: 'Female',
          contact: { phone: '+1 (555) 345-6789', email: 'e.rostova@example.com' },
          symptoms: ['Night sweats', 'Unexplained weight loss (6kg)', 'Hemoptysis trace'],
          medicalHistory: ['Asthma (childhood)', 'Travel to endemic region'],
          smokingStatus: 'Never',
          status: 'Admitted',
          assignedDoctor: doctorId,
          notes: 'High clinical suspicion for pulmonary tuberculosis; sputum AFB and urgent chest X-ray required.',
          scanCount: 0,
        },
        {
          patientId: 'PAT-1003',
          name: 'David K. Lawson',
          age: 67,
          gender: 'Male',
          contact: { phone: '+1 (555) 456-7890', email: 'd.lawson@example.com' },
          symptoms: ['Acute pleuritic right chest pain', 'Sudden shortness of breath', 'Tachycardia'],
          medicalHistory: ['COPD Gold Stage II', 'Coronary artery disease', 'Active smoker'],
          smokingStatus: 'Current',
          status: 'Critical',
          assignedDoctor: doctorId,
          notes: 'Emergency admission. Suspected spontaneous pneumothorax or acute pleural effusion.',
          scanCount: 0,
        },
        {
          patientId: 'PAT-1004',
          name: 'Sarah Chen',
          age: 34,
          gender: 'Female',
          contact: { phone: '+1 (555) 567-8901', email: 's.chen@example.com' },
          symptoms: ['Dry persistent cough', 'Fatigue', 'Loss of smell/taste'],
          medicalHistory: ['No prior chronic conditions', 'Allergic rhinitis'],
          smokingStatus: 'Never',
          status: 'Outpatient',
          assignedDoctor: doctorId,
          notes: 'Post-viral pulmonary assessment; bilateral ground-glass opacity screening.',
          scanCount: 0,
        },
        {
          patientId: 'PAT-1005',
          name: 'Marcus Vance',
          age: 72,
          gender: 'Male',
          contact: { phone: '+1 (555) 678-9012', email: 'm.vance@example.com' },
          symptoms: ['Persistent wheezing', 'Morning sputum production'],
          medicalHistory: ['Severe panlobular emphysema', 'Osteoarthritis'],
          smokingStatus: 'Former',
          status: 'Discharged',
          assignedDoctor: doctorId,
          notes: 'Post-discharge follow-up for hyperinflation and bullous lung monitoring.',
          scanCount: 0,
        },
      ];

      await Patient.insertMany(demoPatients);
      console.log('Demo pulmonary patients seeded: PAT-1001 to PAT-1005');
    }
  } catch (err) {
    console.error('Error during demo patient initialization:', err.message);
  }
}
