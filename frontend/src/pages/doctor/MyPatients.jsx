import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Plus, RefreshCw, AlertCircle, Check,
  FolderOpen, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { patientsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

const LIST_STATE_KEY = 'doctor_patients_list_state_v1'

function loadSavedListState() {
  try {
    const raw = sessionStorage.getItem(LIST_STATE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export default function MyPatients() {
  const navigate = useNavigate()
  const saved = loadSavedListState()

  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')

  // Search/filter/page kept in component + sessionStorage (never in shared URLs)
  const [searchInput, setSearchInput] = useState(saved?.search || '')
  const [debouncedSearch, setDebouncedSearch] = useState(saved?.search || '')
  const [statusFilter, setStatusFilter] = useState(saved?.status || 'All')
  const [page, setPage] = useState(saved?.page || 1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const LIMIT = 15

  const [showAddModal, setShowAddModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    phone: '',
    email: '',
    status: 'Outpatient',
    smokingStatus: 'Never',
    symptoms: '',
    medicalHistory: '',
    notes: '',
  })
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const lastFocusedPatientRef = useRef(saved?.focusedId || null)

  usePageHeader(
    'My Patients',
    null,
    <button
      type="button"
      onClick={() => {
        setFormError('')
        setShowAddModal(true)
      }}
      className="btn-primary min-h-[40px] text-xs font-semibold px-3.5"
    >
      <Plus className="w-4 h-4" />
      <span>Register Patient</span>
    </button>
  )

  // Debounce server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) setPage(1)
        return searchInput
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Persist list state + scroll position on change
  useEffect(() => {
    try {
      sessionStorage.setItem(
        LIST_STATE_KEY,
        JSON.stringify({
          search: searchInput,
          status: statusFilter,
          page,
          focusedId: lastFocusedPatientRef.current,
        })
      )
    } catch {
      // ignore storage errors
    }
  }, [searchInput, statusFilter, page])

  const fetchPatients = useCallback(async (signal) => {
    setLoading(true)
    setFetchError('')
    try {
      const res = await patientsApi.list(
        {
          page,
          limit: LIMIT,
          ...(debouncedSearch.trim() && { search: debouncedSearch.trim() }),
          ...(statusFilter !== 'All' && { status: statusFilter }),
        },
        { signal }
      )
      if (signal?.aborted) return
      setPatients(res.data?.patients || [])
      setTotal(res.data?.total ?? 0)
      setTotalPages(res.data?.pages ?? 1)
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setPatients([])
      setFetchError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Unable to load authorized patients.'
      )
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [page, debouncedSearch, statusFilter])

  useEffect(() => {
    const controller = new AbortController()
    fetchPatients(controller.signal)
    return () => controller.abort()
  }, [fetchPatients])

  // Restore scroll & focus when returning from a chart
  useEffect(() => {
    if (loading || patients.length === 0) return
    const savedState = loadSavedListState()
    if (savedState?.scrollTop) {
      const scroller = document.getElementById('main-scroll-region')
      if (scroller) scroller.scrollTop = savedState.scrollTop
    }
    if (savedState?.focusedId) {
      const btn = document.getElementById(`open-chart-${savedState.focusedId}`)
      btn?.focus()
    }
  }, [loading, patients])

  const openPatientChart = (patientId) => {
    lastFocusedPatientRef.current = patientId
    try {
      const scroller = document.getElementById('main-scroll-region')
      sessionStorage.setItem(
        LIST_STATE_KEY,
        JSON.stringify({
          search: searchInput,
          status: statusFilter,
          page,
          focusedId: patientId,
          scrollTop: scroller ? scroller.scrollTop : 0,
        })
      )
    } catch {
      // ignore
    }
    navigate(`/doctor/patients/${patientId}`)
  }

  const handleCreatePatient = async (e) => {
    e.preventDefault()
    setFormError('')
    setSuccess('')

    if (!form.name.trim()) {
      setFormError('Patient name is required.')
      return
    }
    if (form.age === '' || Number(form.age) < 0 || Number(form.age) > 130) {
      setFormError('Please enter a valid age between 0 and 130.')
      return
    }

    setCreating(true)
    try {
      const payload = {
        name: form.name.trim(),
        age: Number(form.age),
        gender: form.gender,
        contact: { phone: form.phone.trim(), email: form.email.trim() },
        status: form.status,
        smokingStatus: form.smokingStatus,
        symptoms: form.symptoms.split(',').map((s) => s.trim()).filter(Boolean),
        medicalHistory: form.medicalHistory.split(',').map((s) => s.trim()).filter(Boolean),
        notes: form.notes.trim(),
      }

      const res = await patientsApi.create(payload)
      if (res.data?.success) {
        setSuccess(`Chart created for ${res.data.patient.name} (${res.data.patient.patientId}).`)
        setShowAddModal(false)
        setForm({
          name: '',
          age: '',
          gender: 'Male',
          phone: '',
          email: '',
          status: 'Outpatient',
          smokingStatus: 'Never',
          symptoms: '',
          medicalHistory: '',
          notes: '',
        })
        fetchPatients()
      }
    } catch (err) {
      setFormError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to create patient record.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      {/* Search & Filters */}
      <div className="card p-4 bg-white border border-warm-300 shadow-card flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search by patient name or ID (e.g. PAT-1001)..."
              className="input pl-9 pr-4 py-2 text-sm min-h-[44px]"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <select
            className="input min-h-[44px] text-sm sm:w-44"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter patients by clinical status"
          >
            <option value="All">All Statuses</option>
            <option value="Outpatient">Outpatient</option>
            <option value="Admitted">Admitted</option>
            <option value="Critical">Critical</option>
            <option value="Discharged">Discharged</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => fetchPatients()}
          className="btn-secondary min-h-[44px] text-sm px-3.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {success && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {fetchError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button type="button" onClick={() => fetchPatients()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Patient Directory Table / Responsive List */}
      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-text-muted">Loading authorized patient charts...</div>
        ) : patients.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-base font-bold text-forest">
              {debouncedSearch || statusFilter !== 'All'
                ? 'No matching patients found'
                : 'No authorized patients yet'}
            </p>
            <p className="text-sm text-text-secondary max-w-md mx-auto">
              {debouncedSearch || statusFilter !== 'All'
                ? 'Try clearing your search or status filter.'
                : 'Accept a patient examination request or register a new patient chart to begin.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient & Identifiers</th>
                  <th>Age / Gender</th>
                  <th>Status</th>
                  <th>Last Study</th>
                  <th>Pending Tasks</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="min-w-0">
                        <p className="font-bold text-forest text-sm">{p.name}</p>
                        <p className="text-xs text-text-secondary font-mono">
                          {p.patientId}
                          {p.contact?.email ? ` · ${p.contact.email}` : p.contact?.phone ? ` · ${p.contact.phone}` : ''}
                        </p>
                      </div>
                    </td>
                    <td className="text-sm text-forest">
                      {p.age} yrs · {p.gender}
                    </td>
                    <td>
                      <span
                        className={`badge text-xs ${
                          p.status === 'Critical'
                            ? 'badge-red'
                            : p.status === 'Admitted'
                              ? 'badge-amber'
                              : p.status === 'Discharged'
                                ? 'badge-gray'
                                : 'badge-green'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="text-xs text-text-secondary">
                      {p.lastScan ? (
                        <div>
                          <p className="font-mono text-forest truncate max-w-[180px]">
                            {p.lastScan.originalFilename}
                          </p>
                          <p>{new Date(p.lastScan.createdAt).toLocaleDateString()}</p>
                        </div>
                      ) : (
                        <span>No scans ({p.realScanCount ?? p.scanCount ?? 0})</span>
                      )}
                    </td>
                    <td>
                      {p.pendingTasks > 0 ? (
                        <span className="badge badge-amber text-xs">{p.pendingTasks} pending</span>
                      ) : (
                        <span className="text-xs text-text-muted">None</span>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        id={`open-chart-${p._id}`}
                        type="button"
                        onClick={() => openPatientChart(p._id)}
                        className="btn-primary btn-sm min-h-[40px] text-xs px-3.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Open chart</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-t border-warm-200 text-xs">
            <span className="text-text-secondary">
              Page {page} of {totalPages} · {total} authorized patient(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary min-h-[40px] px-3 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary min-h-[40px] px-3 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Accessible Register Patient Modal */}
      <AccessibleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Register New Patient Chart"
        subtitle="Creates a patient chart assigned to your physician account."
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="btn-secondary min-h-[44px] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="register-patient-form"
              disabled={creating}
              className="btn-primary min-h-[44px] text-sm"
            >
              {creating ? 'Creating...' : 'Save Patient Chart'}
            </button>
          </>
        }
      >
        <form id="register-patient-form" onSubmit={handleCreatePatient} className="space-y-4">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="input-label">Full Name *</label>
            <input
              type="text"
              required
              placeholder="Patient full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="input-label">Age *</label>
              <input
                type="number"
                required
                min="0"
                max="130"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </div>
            <div>
              <label className="input-label">Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="input-label">Clinical Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="Outpatient">Outpatient</option>
                <option value="Admitted">Admitted</option>
                <option value="Critical">Critical</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="input-label">Phone</label>
              <input
                type="text"
                placeholder="+1 (555) 000-0000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="input-label">Email</label>
              <input
                type="email"
                placeholder="patient@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="input-label">Presenting Symptoms (comma-separated)</label>
            <input
              type="text"
              placeholder="e.g. Cough, Shortness of breath"
              value={form.symptoms}
              onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Medical History (comma-separated)</label>
            <input
              type="text"
              placeholder="e.g. Asthma, Hypertension"
              value={form.medicalHistory}
              onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Clinical Notes</label>
            <textarea
              rows={2}
              placeholder="Baseline physician notes..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </AccessibleModal>
    </div>
  )
}
