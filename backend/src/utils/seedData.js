import mongoose from 'mongoose';
import { Readable } from 'stream';
import config from '../config/index.js';
import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Scan from '../models/Scan.js';
import { getGridFSBucket } from '../config/db.js';

/**
 * 1x1 transparent PNG or minimal valid PNG buffer to use as a fallback chest radiograph
 */
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export async function seedDatabase() {
  console.log('[Seeder] Connecting to MongoDB...');
  await mongoose.connect(config.mongoUri);

  console.log('[Seeder] Seeding Users...');
  const usersData = [
    {
      name: 'Dr. K. Radhakrishnan, MD, DM',
      email: 'doctor@hospital.com',
      password: 'Doctor@123',
      role: 'doctor',
      department: 'Pulmonology',
      licenseNumber: 'TNMC-89241',
    },
    {
      name: 'System Administrator (R. Sundar)',
      email: 'admin@hospital.com',
      password: 'Admin@123',
      role: 'admin',
      department: 'Clinical IT',
      licenseNumber: 'IT-001',
    },
    {
      name: 'Demo Patient (K. Vijayaraghavan)',
      email: 'patient@hospital.com',
      password: 'Patient@123',
      role: 'patient',
    },
  ];

  const createdUsers = [];
  const bcrypt = (await import('bcryptjs')).default;
  for (const u of usersData) {
    const hashedPassword = await bcrypt.hash(u.password, 10);
    let existing = await User.findOneAndUpdate(
      { email: u.email },
      { $set: { ...u, password: hashedPassword } },
      { upsert: true, new: true }
    );
    console.log(`[Seeder] Synchronized user: ${existing.name} (${u.email})`);
    createdUsers.push(existing);
  }

  const doctorUser = createdUsers[0];

  console.log('[Seeder] Seeding Patients with South Indian Clinical Records...');
  const patientsData = [
    {
      patientId: 'PAT-001',
      name: 'K. Vijayaraghavan',
      age: 54,
      gender: 'Male',
      contact: { phone: '+91 98401 23456', email: 'vijayaraghavan.k@email.in', address: '42 Anna Salai, T. Nagar, Chennai, Tamil Nadu' },
      symptoms: ['Chronic cough', 'Mild hemoptysis', 'Unintentional weight loss'],
      medicalHistory: ['Hypertension', 'Former beedi/cigarette smoker (30 pack-years)', 'Chronic bronchitis'],
      smokingStatus: 'Former',
      status: 'Admitted',
      assignedDoctor: doctorUser._id,
      notes: 'Referred for urgent chest imaging following persistent 3-month cough and 8kg weight reduction. RUL mass suspicion.',
      scanCount: 1,
    },
    {
      patientId: 'PAT-002',
      name: 'Lakshmi Narayanan',
      age: 42,
      gender: 'Female',
      contact: { phone: '+91 94432 87654', email: 'lakshmi.narayanan@email.in', address: '18 Cross Cut Rd, Gandhipuram, Coimbatore, Tamil Nadu' },
      symptoms: ['Pleuritic chest pain', 'Low-grade fever', 'Night sweats'],
      medicalHistory: ['Bronchial asthma', 'Seasonal allergies'],
      smokingStatus: 'Never',
      status: 'Outpatient',
      assignedDoctor: doctorUser._id,
      notes: 'Investigating sharp unilateral chest pain worsening with deep inspiration. Rule out lobar pneumonia or effusion.',
      scanCount: 1,
    },
    {
      patientId: 'PAT-003',
      name: 'P. Ramachandran',
      age: 68,
      gender: 'Male',
      contact: { phone: '+91 98840 54321', email: 'ramachandran.p@email.in', address: '77 North Veli Street, Madurai, Tamil Nadu' },
      symptoms: ['Progressive dyspnea', 'Exertional fatigue', 'Wheezing'],
      medicalHistory: ['COPD Gold Stage III', 'Coronary artery disease', 'Current smoker (45 pack-years)'],
      smokingStatus: 'Current',
      status: 'Critical',
      assignedDoctor: doctorUser._id,
      notes: 'Severe COPD exacerbation. SpO2 89% on room air. Requires continuous supplemental O2 and bronchodilator therapy.',
      scanCount: 2,
    },
    {
      patientId: 'PAT-004',
      name: 'Priya Sundaresan',
      age: 35,
      gender: 'Female',
      contact: { phone: '+91 97910 11223', email: 'priya.sundaresan@email.in', address: '120 100ft Road, Indiranagar, Bengaluru, Karnataka' },
      symptoms: ['Dry nocturnal cough', 'Mild chest tightness'],
      medicalHistory: ['Allergic rhinitis', 'Atopic dermatitis'],
      smokingStatus: 'Never',
      status: 'Outpatient',
      assignedDoctor: doctorUser._id,
      notes: 'Routine evaluation for adult-onset cough variant asthma. Baseline PA chest radiograph requested.',
      scanCount: 0,
    },
    {
      patientId: 'PAT-005',
      name: 'D. Chandrasekaran',
      age: 59,
      gender: 'Male',
      contact: { phone: '+91 98412 33445', email: 'd.chandrasekaran@email.in', address: '304 MG Road, Ernakulam, Kochi, Kerala' },
      symptoms: ['Blood-streaked sputum', 'Hoarseness', 'Right shoulder pain'],
      medicalHistory: ['Asbestos exposure (Cochin shipyard worker)', 'Current smoker (35 pack-years)'],
      smokingStatus: 'Current',
      status: 'Admitted',
      assignedDoctor: doctorUser._id,
      notes: 'Suspicion of superior sulcus (Pancoast) tumor or lung apex lesion given radicular pain and occupational exposure.',
      scanCount: 1,
    },
    {
      patientId: 'PAT-006',
      name: 'Gayatri Venkataraman',
      age: 48,
      gender: 'Female',
      contact: { phone: '+91 94440 66778', email: 'gayatri.venkat@email.in', address: '89 Thillai Nagar, Tiruchirappalli, Tamil Nadu' },
      symptoms: ['None (Pre-operative clearance)'],
      medicalHistory: ['Osteoarthritis', 'Laparoscopic cholecystectomy scheduled'],
      smokingStatus: 'Never',
      status: 'Discharged',
      assignedDoctor: doctorUser._id,
      notes: 'Standard pre-operative PA/lateral chest radiograph clearance for elective lap chole. Lungs clear.',
      scanCount: 1,
    },
  ];

  const createdPatients = [];
  for (const p of patientsData) {
    let existing = await Patient.findOneAndUpdate(
      { patientId: p.patientId },
      { $set: p },
      { upsert: true, new: true }
    );
    console.log(`[Seeder] Synchronized patient: ${existing.name} (${p.patientId})`);
    createdPatients.push(existing);
  }

  // Seed sample scans into GridFS
  console.log('[Seeder] Seeding Scans in GridFS...');
  const bucket = getGridFSBucket();
  if (bucket && createdPatients.length > 0) {
    const p1 = createdPatients[0]; // K. Vijayaraghavan
    const existingScan = await Scan.findOne({ patientId: p1._id });
    if (!existingScan) {
      const buffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64');
      const uploadStream = bucket.openUploadStream('chest_xray_pa_john_doe.png', {
        metadata: {
          patientId: p1._id.toString(),
          uploadedBy: doctorUser._id.toString(),
          mimeType: 'image/png',
        },
      });

      const readable = new Readable();
      readable.push(buffer);
      readable.push(null);

      await new Promise((resolve, reject) => {
        readable.pipe(uploadStream)
          .on('error', reject)
          .on('finish', resolve);
      });

      const scanDoc = await Scan.create({
        patientId: p1._id,
        fileId: uploadStream.id,
        originalFilename: 'chest_xray_pa_john_doe.png',
        mimeType: 'image/png',
        fileSize: buffer.length,
        status: 'complete',
        clinicalNotes: 'PA view upright chest radiograph. Persistent cough with haemoptysis.',
        uploadedBy: doctorUser._id,
        dimensions: { width: 1024, height: 1024 },
        prediction: {
          conditions: [
            { name: 'Malignant Nodule', confidence: 0.614 },
            { name: 'Benign Mass', confidence: 0.231 },
            { name: 'Normal / Non-suspicious', confidence: 0.120 },
            { name: 'Adenocarcinoma', confidence: 0.035 },
          ],
          overallConfidence: 0.614,
          modelVersion: 'DenseNet-121-CXR-v1.4',
          processedAt: new Date(),
          provider: 'local-pipeline-sim',
        },
      });

      console.log(`[Seeder] Created scan for ${p1.name}: ${scanDoc._id}`);
    }
  }

  console.log('[Seeder] Database seeding finished successfully!');
}

if (process.argv[1]?.endsWith('seedData.js')) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seeder] Error:', err);
      process.exit(1);
    });
}
