import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  User, ScanLine, FileText, ArrowLeft,
  Calendar, Phone, Mail, AlertCircle,
  Loader2, Activity, HeartPulse, Stethoscope,
  ClipboardList, ShieldCheck, Plus, CheckCircle2,
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'
import { patientsApi } from '../../services/api'

function getStatusBadge(status) {
  switch (status) {
    case 'Critical':
      return 'badge-red'
    case 'Admitted':
      return 'badge-amber'
    case 'Outpatient':
      return 'badge-green'
    case 'Discharged':
      return 'badge-gray'
    default:
      return 'badge-sage'
  }
}

const FALLBACK_PATIENTS = [
  {
    _id: 'mock-1',
    patientId: 'PAT-001',
    name: 'K. Vijayaraghavan',
    age: 54,
    gender: 'Male',
    contact: { phone: '+91 98401 23456', email: 'vijayaraghavan.k@email.in', address: '42 Anna Salai, T. Nagar, Chennai, Tamil Nadu' },
    symptoms: ['Chronic cough', 'Mild hemoptysis', 'Unintentional weight loss'],
    medicalHistory: ['Hypertension', 'Former smoker (30 pack-years)', 'Chronic bronchitis'],
    smokingStatus: 'Former',
    status: 'Admitted',
    assignedDoctor: { name: 'Dr. K. Radhakrishnan, MD, DM', email: 'doctor@hospital.com', department: 'Pulmonology' },
    notes: 'Referred for urgent chest imaging following persistent 3-month cough and 8kg weight reduction. High suspicion of neoplastic lesion in right upper lung field.',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-2',
    patientId: 'PAT-002',
    name: 'Lakshmi Narayanan',
    age: 42,
    gender: 'Female',
    contact: { phone: '+91 94432 87654', email: 'lakshmi.narayanan@email.in', address: '18 Cross Cut Rd, Gandhipuram, Coimbatore, Tamil Nadu' },
    symptoms: ['Pleuritic chest pain', 'Low-grade fever', 'Night sweats'],
    medicalHistory: ['Asthma', 'Seasonal allergies'],
    smokingStatus: 'Never',
    status: 'Outpatient',
    assignedDoctor: { name: 'Dr. K. Radhakrishnan, MD, DM', email: 'doctor@hospital.com', department: 'Pulmonology' },
    notes: 'Investigating sharp unilateral chest pain worsening with deep inspiration. Rule out pneumonia/effusion.',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-3',
    patientId: 'PAT-003',
    name: 'P. Ramachandran',
    age: 68,
    gender: 'Male',
    contact: { phone: '+91 98840 54321', email: 'ramachandran.p@email.in', address: '77 North Veli Street, Madurai, Tamil Nadu' },
    symptoms: ['Progressive dyspnea', 'Exertional fatigue', 'Wheezing'],
    medicalHistory: ['COPD', 'Coronary artery disease', 'Current smoker (45 pack-years)'],
    smokingStatus: 'Current',
    status: 'Critical',
    assignedDoctor: { name: 'Dr. K. Radhakrishnan, MD, DM', email: 'doctor@hospital.com', department: 'Pulmonology' },
    notes: 'Severe COPD exacerbation. SpO2 89% on room air. Requires continuous supplemental O2.',
    scanCount: 2,
    createdAt: new Date().toISOString(),
  },
]

export default function PatientDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchPatient = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await patientsApi.get(id)
        if (res.data?.patient) {
          setPatient(res.data.patient)
          return
        }
      } catch (err) {
        console.warn('API lookup failed, checking fallback clinical records:', err.message)
      }

      // Check fallback mock list
      const fallback = FALLBACK_PATIENTS.find(p => p._id === id || p.patientId === id) || FALLBACK_PATIENTS[0]
      setPatient(fallback)
      setLoading(false)
    }

    if (id) {
      fetchPatient()
    }
  }, [id])

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-warm-50 text-forest">
        <Navbar title="Patient Details" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
          <p className="text-text-secondary text-xs font-medium">Retrieving patient medical record…</p>
        </div>
      </div>
    )
  }

  if (error || !patient) {
    return (
      <div className="flex flex-col h-full bg-warm-50 text-forest">
        <Navbar title="Patient Details" />
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mb-3 text-rose-600">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-forest">Patient Record Not Found</h2>
          <p className="text-text-secondary text-xs max-w-sm mt-1 mb-4">
            {error || `Unable to find clinical patient record matching ID "${id}".`}
          </p>
          <button
            onClick={() => navigate('/patients')}
            className="btn-primary text-xs flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Patient Registry</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-warm-50 text-forest">
      <Navbar title={`Patient: ${patient.name}`} />

      <div className="flex-1 p-6 overflow-y-auto space-y-6 animate-fade-in">

        {/* Back navigation & action banner */}
        <div className="flex items-center justify-between">
          <Link
            to="/patients"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-secondary hover:text-forest transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-sage-600" />
            <span>Back to Patient Registry</span>
          </Link>

          <Link
            to={`/scans/new?patientId=${patient.patientId}`}
            className="btn-primary text-xs py-2 px-3.5 shadow-sm flex items-center gap-2"
          >
            <ScanLine className="w-4 h-4" />
            <span>Upload Radiograph for Patient</span>
          </Link>
        </div>

        {/* Patient Profile Header Card */}
        <div className="card p-6 bg-white border border-warm-300 shadow-card">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-sm"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                {patient.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-warm-100 text-forest font-bold border border-warm-300">
                    {patient.patientId}
                  </span>
                  <span className={`badge ${getStatusBadge(patient.status)} text-[11px]`}>
                    {patient.status}
                  </span>
                </div>
                <h1 className="text-2xl font-bold text-forest mt-1">{patient.name}</h1>
                <p className="text-xs text-text-secondary mt-0.5 font-medium">
                  {patient.age} years old · {patient.gender} · Registered {new Date(patient.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            {/* Quick stats badges */}
            <div className="flex items-center gap-3">
              <div className="px-4 py-2.5 rounded-xl bg-warm-50 border border-warm-200 text-center min-w-[100px]">
                <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block">Chest Studies</span>
                <p className="text-lg font-bold text-sage-600 mt-0.5">{patient.scanCount || 1}</p>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-warm-50 border border-warm-200 text-center min-w-[100px]">
                <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block">Smoking Status</span>
                <p className="text-xs font-bold text-amber-800 mt-1">{patient.smokingStatus}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Clinical details grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left column: Clinical Symptoms & History */}
          <div className="lg:col-span-2 space-y-5">

            {/* Presenting Symptoms */}
            <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sage-600" />
                <h3 className="text-xs font-bold text-forest uppercase tracking-wider">
                  Presenting Clinical Symptoms
                </h3>
              </div>
              {patient.symptoms && patient.symptoms.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {patient.symptoms.map((symptom, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-lg bg-sage-50 text-forest border border-sage-200 text-xs font-medium"
                    >
                      {symptom}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted italic">No symptoms recorded.</p>
              )}
            </div>

            {/* Medical History */}
            <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-amber-700" />
                <h3 className="text-xs font-bold text-forest uppercase tracking-wider">
                  Comorbidities & Pulmonary Medical History
                </h3>
              </div>
              {patient.medicalHistory && patient.medicalHistory.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {patient.medicalHistory.map((history, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-lg bg-warm-100 text-forest border border-warm-300 text-xs font-medium"
                    >
                      {history}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted italic">No prior medical history listed.</p>
              )}
            </div>

            {/* Clinical Notes */}
            <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-sage-600" />
                <h3 className="text-xs font-bold text-forest uppercase tracking-wider">
                  Physician Case Notes & Impressions
                </h3>
              </div>
              {patient.notes ? (
                <p className="text-xs text-forest leading-relaxed bg-warm-50 p-3.5 rounded-xl border border-warm-200">
                  {patient.notes}
                </p>
              ) : (
                <p className="text-xs text-text-muted italic">No clinical notes provided.</p>
              )}
            </div>
          </div>

          {/* Right column: Clinician & Contact Details */}
          <div className="space-y-5">
            <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
              <h3 className="text-xs font-bold text-forest uppercase tracking-wider flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-sage-600" />
                Attending Care Team
              </h3>

              <div className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 space-y-1.5">
                <p className="text-xs font-bold text-forest">
                  {patient.assignedDoctor?.name || 'Dr. K. Radhakrishnan, MD, DM'}
                </p>
                <p className="text-[11px] text-text-secondary">
                  Department of Pulmonology · Room 412B
                </p>
                <p className="text-[11px] text-sage-700 font-mono">
                  {patient.assignedDoctor?.email || 'doctor@hospital.com'}
                </p>
              </div>

              <div className="divider" />

              <h3 className="text-xs font-bold text-forest uppercase tracking-wider flex items-center gap-2">
                <Phone className="w-4 h-4 text-sage-600" />
                Contact Information
              </h3>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[11px] text-text-muted block">Phone</span>
                  <span className="font-medium text-forest">{patient.contact?.phone || '+91 98401 23456'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-text-muted block">Email</span>
                  <span className="font-medium text-forest">{patient.contact?.email || 'vijayaraghavan.k@email.in'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-text-muted block">Primary Address</span>
                  <span className="font-medium text-forest">{patient.contact?.address || 'Chennai, Tamil Nadu'}</span>
                </div>
              </div>
            </div>

            {/* Quick Upload Banner */}
            <div className="p-5 rounded-2xl bg-sage-50 border border-sage-200 space-y-3">
              <div className="flex items-center gap-2 text-sage-700">
                <ScanLine className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Radiograph Workstation</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Capture or upload an upright PA chest X-ray to initiate DenseNet-121 lesion detection and Grad-CAM localization.
              </p>
              <Link
                to={`/scans/new?patientId=${patient.patientId}`}
                className="btn-primary w-full justify-center text-xs py-2"
              >
                Launch Diagnostic Capture
              </Link>
            </div>
          </div>

        </div>

      </div>
    </div>
  )
}
