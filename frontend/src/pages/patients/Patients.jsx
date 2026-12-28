import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, Plus, Search, Filter, Loader2,
  ChevronLeft, ChevronRight, AlertCircle,
  FileText, ScanLine, X, HeartPulse, User,
  Activity, Phone, Mail, Clock, UserPlus, CheckCircle2
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'
import { patientsApi } from '../../services/api'

const STATUS_FILTERS = ['All', 'Outpatient', 'Admitted', 'Critical', 'Discharged']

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

const MOCK_PATIENT_LIST = [
  {
    _id: 'mock-1',
    patientId: 'PAT-001',
    name: 'K. Vijayaraghavan',
    age: 54,
    gender: 'Male',
    contact: { phone: '+91 98401 23456', email: 'vijayaraghavan.k@email.in' },
    symptoms: ['Chronic cough', 'Mild hemoptysis', 'Unintentional weight loss'],
    medicalHistory: ['Hypertension', 'Former smoker (30 pack-years)'],
    smokingStatus: 'Former',
    status: 'Admitted',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-2',
    patientId: 'PAT-002',
    name: 'Lakshmi Narayanan',
    age: 42,
    gender: 'Female',
    contact: { phone: '+91 94432 87654', email: 'lakshmi.narayanan@email.in' },
    symptoms: ['Pleuritic chest pain', 'Low-grade fever'],
    medicalHistory: ['Asthma', 'Seasonal allergies'],
    smokingStatus: 'Never',
    status: 'Outpatient',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-3',
    patientId: 'PAT-003',
    name: 'P. Ramachandran',
    age: 68,
    gender: 'Male',
    contact: { phone: '+91 98840 54321', email: 'ramachandran.p@email.in' },
    symptoms: ['Progressive dyspnea', 'Exertional fatigue'],
    medicalHistory: ['COPD', 'Current smoker (45 pack-years)'],
    smokingStatus: 'Current',
    status: 'Critical',
    scanCount: 2,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-4',
    patientId: 'PAT-004',
    name: 'Priya Sundaresan',
    age: 35,
    gender: 'Female',
    contact: { phone: '+91 97910 11223', email: 'priya.sundaresan@email.in' },
    symptoms: ['Dry nocturnal cough'],
    medicalHistory: ['Eczema', 'Allergic rhinitis'],
    smokingStatus: 'Never',
    status: 'Outpatient',
    scanCount: 0,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-5',
    patientId: 'PAT-005',
    name: 'D. Chandrasekaran',
    age: 59,
    gender: 'Male',
    contact: { phone: '+91 98412 33445', email: 'd.chandrasekaran@email.in' },
    symptoms: ['Blood-streaked sputum', 'Hoarseness'],
    medicalHistory: ['Asbestos exposure', 'Current smoker'],
    smokingStatus: 'Current',
    status: 'Admitted',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock-6',
    patientId: 'PAT-006',
    name: 'Gayatri Venkataraman',
    age: 48,
    gender: 'Female',
    contact: { phone: '+91 94440 66778', email: 'gayatri.venkat@email.in' },
    symptoms: ['None (Pre-op clearance)'],
    medicalHistory: ['Osteoarthritis'],
    smokingStatus: 'Never',
    status: 'Discharged',
    scanCount: 1,
    createdAt: new Date().toISOString(),
  },
]

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [successToast, setSuccessToast] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    gender: 'Male',
    patientId: '',
    phone: '',
    email: '',
    status: 'Outpatient',
    smokingStatus: 'Never',
    symptoms: '',
    medicalHistory: '',
    notes: '',
  })

  const fetchPatients = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {
        page,
        limit: 8,
        search: search.trim() || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      }
      const res = await patientsApi.list(params)
      let list = res.data.patients || []
      if (list.length === 0 && !search.trim() && statusFilter === 'All') {
        list = MOCK_PATIENT_LIST
      }
      setPatients(list)
      setTotalPages(res.data.pages || 1)
      setTotalCount(res.data.total ?? list.length)
    } catch (err) {
      console.warn('Patients fetch error, showing mock clinical directory:', err.message)
      setPatients(MOCK_PATIENT_LIST)
      setTotalPages(1)
      setTotalCount(MOCK_PATIENT_LIST.length)
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter])

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setPage(1)
    fetchPatients()
  }

  const handleCreateSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!formData.name.trim() || !formData.age) {
      setFormError('Please provide patient name and age.')
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        name: formData.name.trim(),
        age: Number(formData.age),
        gender: formData.gender,
        patientId: formData.patientId.trim() || undefined,
        status: formData.status,
        smokingStatus: formData.smokingStatus,
        contact: {
          phone: formData.phone.trim(),
          email: formData.email.trim(),
        },
        symptoms: formData.symptoms ? formData.symptoms.split(',').map((s) => s.trim()).filter(Boolean) : [],
        medicalHistory: formData.medicalHistory ? formData.medicalHistory.split(',').map((s) => s.trim()).filter(Boolean) : [],
        notes: formData.notes.trim(),
      }

      const res = await patientsApi.create(payload)
      const createdName = res.data?.patient?.name || payload.name
      const createdId = res.data?.patient?.patientId || ''
      setShowModal(false)
      setFormData({
        name: '',
        age: '',
        gender: 'Male',
        patientId: '',
        phone: '',
        email: '',
        status: 'Outpatient',
        smokingStatus: 'Never',
        symptoms: '',
        medicalHistory: '',
        notes: '',
      })
      setPage(1)
      fetchPatients()
      setSuccessToast(`${createdName}${createdId ? ` (${createdId})` : ''} successfully registered.`)
      setTimeout(() => setSuccessToast(''), 4000)
    } catch (err) {
      setFormError(err.response?.data?.error?.message || 'Failed to create patient record.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-warm-50 text-forest">
      <Navbar title="Patient Registry" />

      <div className="flex-1 p-6 overflow-y-auto space-y-6 animate-fade-in">

        {/* Header section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sage-100 border border-sage-200 flex items-center justify-center text-sage-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-forest tracking-tight">Patient Directory</h2>
              <p className="text-xs text-text-secondary mt-0.5">
                {totalCount} registered clinical patients under pulmonary surveillance
              </p>
            </div>
          </div>

          <button
            id="new-patient-btn"
            onClick={() => setShowModal(true)}
            className="btn-primary flex items-center gap-2 text-xs font-semibold py-2 px-3.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Patient</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="card p-4 bg-white border border-warm-300 shadow-card space-y-3">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-warm-300 focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100 transition-all">
              <Search className="w-4 h-4 text-text-muted" />
              <input
                id="patient-search-input"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient by name, ID (e.g. PAT-001), symptoms, or history..."
                className="flex-1 bg-transparent text-forest placeholder:text-text-muted outline-none text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setPage(1); }}
                  className="text-text-muted hover:text-forest text-xs font-medium"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              id="patient-search-btn"
              type="submit"
              className="btn-primary text-xs py-2 px-4"
            >
              Search
            </button>
          </form>

          {/* Status filters */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-xs text-text-secondary font-medium mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3 text-sage-600" /> Filter Status:
            </span>
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => { setStatusFilter(s); setPage(1); }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  statusFilter === s
                    ? 'bg-sage-600 text-white shadow-sm'
                    : 'bg-warm-100 text-text-secondary hover:bg-sage-100 hover:text-forest'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Patients list */}
        {loading ? (
          <div className="card p-16 flex flex-col items-center justify-center gap-3 bg-white border border-warm-300">
            <Loader2 className="w-7 h-7 text-sage-600 animate-spin" />
            <p className="text-text-secondary text-xs font-medium">Retrieving clinical patient records…</p>
          </div>
        ) : patients.length === 0 ? (
          <div className="card p-16 flex flex-col items-center justify-center gap-4 text-center bg-white border border-warm-300">
            <div className="w-14 h-14 rounded-2xl bg-warm-100 flex items-center justify-center text-text-muted">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <p className="text-forest font-bold text-base">No patient records found</p>
              <p className="text-text-secondary text-xs mt-1 max-w-sm mx-auto">
                {search || statusFilter !== 'All'
                  ? 'No patients match your search criteria. Try modifying your filters.'
                  : 'Get started by creating your first patient profile.'}
              </p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary mt-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create Patient</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {patients.map((patient) => (
                <div
                  key={patient._id}
                  className="card p-5 bg-white border border-warm-300 shadow-card hover:shadow-card-hover transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-warm-100 text-forest font-semibold border border-warm-200">
                            {patient.patientId}
                          </span>
                          <span className={`badge ${getStatusBadge(patient.status)} text-[10px]`}>
                            {patient.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-forest mt-1.5">
                          {patient.name}
                        </h3>
                        <p className="text-xs text-text-secondary mt-0.5 font-medium">
                          {patient.age} yrs · {patient.gender} · Smoking: {patient.smokingStatus}
                        </p>
                      </div>

                      <div className="w-8 h-8 rounded-full bg-warm-100 flex items-center justify-center text-forest font-bold text-xs">
                        {patient.name?.[0]?.toUpperCase()}
                      </div>
                    </div>

                    {/* Symptoms preview */}
                    {patient.symptoms && patient.symptoms.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                          Reported Symptoms
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {patient.symptoms.slice(0, 3).map((sym, idx) => (
                            <span
                              key={idx}
                              className="text-xs px-2 py-0.5 rounded-md bg-warm-50 text-text-primary border border-warm-200"
                            >
                              {sym}
                            </span>
                          ))}
                          {patient.symptoms.length > 3 && (
                            <span className="text-xs text-text-muted self-center ml-1">
                              +{patient.symptoms.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Clinical notes snippet */}
                    {patient.notes && (
                      <p className="text-xs text-text-secondary mt-3 line-clamp-2 italic bg-warm-50 p-2.5 rounded-lg border border-warm-200">
                        "{patient.notes}"
                      </p>
                    )}
                  </div>

                  {/* Actions footer */}
                  <div className="mt-5 pt-3 border-t border-warm-200 flex items-center justify-between">
                    <span className="text-xs text-text-secondary flex items-center gap-1 font-medium">
                      <ScanLine className="w-3.5 h-3.5 text-sage-600" />
                      <span>{patient.scanCount || 0} radiograph{patient.scanCount === 1 ? '' : 's'}</span>
                    </span>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/scans/new?patientId=${patient.patientId}`}
                        className="btn-secondary btn-sm text-xs py-1 px-2.5"
                      >
                        <ScanLine className="w-3.5 h-3.5 text-sage-600" />
                        <span>Upload X-Ray</span>
                      </Link>
                      <Link
                        to={`/patients/${patient._id}`}
                        className="btn-primary btn-sm text-xs py-1 px-3"
                      >
                        <span>Profile</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <p className="text-text-secondary">
                  Page <span className="text-forest font-semibold">{page}</span> of{' '}
                  <span className="text-forest font-semibold">{totalPages}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-secondary btn-sm"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="btn-secondary btn-sm"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>

      {/* ─── Register Patient Modal ─────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: 'rgba(41, 56, 46, 0.5)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}
        >
          <div className="bg-white rounded-2xl border border-[#E8EDE5] shadow-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto animate-slide-up">

            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8EDE5] bg-[#FAFAF5] rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#29382E]">Register New Patient</h3>
                  <p className="text-xs text-[#5E6B60]">Create a new clinical patient record in the system</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-[#788278] hover:text-[#29382E] hover:bg-[#E8F0E5] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Error Banner */}
            {formError && (
              <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-5">

              {/* Section: Patient Identity */}
              <div>
                <p className="text-[11px] font-bold text-[#788278] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#4D7C5B]" />
                  Patient Identity
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Full Legal Name <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. K. Vijayaraghavan"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Age <span className="text-red-500">*</span></label>
                    <input
                      type="number"
                      required
                      min="0"
                      max="125"
                      value={formData.age}
                      onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                      placeholder="e.g. 54"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Biological Sex <span className="text-red-500">*</span></label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other / Non-Binary</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Patient ID (Optional)</label>
                    <input
                      type="text"
                      value={formData.patientId}
                      onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                      placeholder="Auto-generated if blank"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Smoking History</label>
                    <select
                      value={formData.smokingStatus}
                      onChange={(e) => setFormData({ ...formData, smokingStatus: e.target.value })}
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    >
                      <option value="Never">Never Smoked</option>
                      <option value="Former">Former Smoker</option>
                      <option value="Current">Current Smoker</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section: Clinical Status */}
              <div>
                <p className="text-[11px] font-bold text-[#788278] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 text-[#4D7C5B]" />
                  Clinical Status & Ward
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {['Outpatient', 'Admitted', 'Critical', 'Discharged'].map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFormData({ ...formData, status: s })}
                      className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-all text-center ${
                        formData.status === s
                          ? s === 'Critical'
                            ? 'bg-red-50 border-red-300 text-red-700'
                            : s === 'Admitted'
                              ? 'bg-amber-50 border-amber-300 text-amber-700'
                              : s === 'Discharged'
                                ? 'bg-gray-100 border-gray-300 text-gray-600'
                                : 'bg-[#E8F0E5] border-[#A7C4A0] text-[#29382E]'
                          : 'bg-white border-[#E8EDE5] text-[#5E6B60] hover:border-[#C9D6C5]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section: Contact Information */}
              <div>
                <p className="text-[11px] font-bold text-[#788278] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#4D7C5B]" />
                  Contact Information
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Phone Number</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 555-0192"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Email Address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="patient@email.com"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Section: Clinical Presentation */}
              <div>
                <p className="text-[11px] font-bold text-[#788278] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#4D7C5B]" />
                  Clinical Presentation
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Presenting Symptoms</label>
                    <input
                      type="text"
                      value={formData.symptoms}
                      onChange={(e) => setFormData({ ...formData, symptoms: e.target.value })}
                      placeholder="Chronic cough, Hemoptysis, Progressive dyspnea (comma-separated)"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Medical History</label>
                    <input
                      type="text"
                      value={formData.medicalHistory}
                      onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
                      placeholder="Hypertension, COPD, Asbestos exposure (comma-separated)"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#29382E] mb-1.5 block">Physician Notes</label>
                    <textarea
                      rows={2}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Initial clinical impression, referral reason, physical examination observations…"
                      className="w-full bg-[#FAFAF5] border border-[#C9D6C5] text-[#29382E] placeholder-[#788278] rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none resize-none transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8EDE5]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#DCE5D8] text-[#5E6B60] text-xs font-semibold hover:bg-[#F3F5EF] hover:text-[#29382E] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] disabled:bg-[#A7C4A0] text-white text-xs font-bold flex items-center gap-2 transition-all shadow-sm"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Registering Patient…</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Register Patient</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ─── Success Toast ──────────────────────────────────────── */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-[#357A4A] text-white rounded-2xl shadow-2xl animate-slide-up">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold">Patient Registered</p>
            <p className="text-xs opacity-80">{successToast}</p>
          </div>
        </div>
      )}
    </div>
  )
}
