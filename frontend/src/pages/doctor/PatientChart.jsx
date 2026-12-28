import { useEffect, useState, useCallback } from 'react'
import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import {
  Activity, ScanLine, FileText, Upload, ArrowLeft,
  Loader2, AlertCircle, User, RefreshCw, ChevronRight,
} from 'lucide-react'
import { patientsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function PatientChart() {
  const { patientId } = useParams()
  const navigate = useNavigate()

  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  usePageHeader(
    patient ? `${patient.name} (${patient.patientId})` : 'Patient Chart',
    '/doctor/my-patients',
    <button
      type="button"
      onClick={() => navigate('/doctor/my-patients')}
      className="btn-secondary min-h-[40px] text-xs px-3"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      <span>Switch patient</span>
    </button>
  )

  const loadPatient = useCallback(async (signal) => {
    setLoading(true)
    setError(null)
    // Synchronously clear previous patient data on route switch
    setPatient(null)

    try {
      const res = await patientsApi.get(patientId, { signal })
      if (signal?.aborted) return
      setPatient(res.data?.patient || null)
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setError({
        status: err.response?.status || 500,
        message:
          err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Unable to load this patient chart.',
      })
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [patientId])

  useEffect(() => {
    const controller = new AbortController()
    if (patientId) loadPatient(controller.signal)
    return () => controller.abort()
  }, [patientId, loadPatient])

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
        <p className="text-sm text-text-secondary">Loading authorized patient chart...</p>
      </div>
    )
  }

  if (error || !patient) {
    return (
      <div className="p-6 max-w-lg mx-auto my-8 card bg-white border border-warm-300 p-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-lg font-bold text-forest">
          {error?.status === 403 ? 'Chart Access Denied' : 'Patient Chart Not Found'}
        </h2>
        <p className="text-sm text-text-secondary">
          {error?.message || 'Unable to locate this patient record.'}
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate('/doctor/my-patients')}
            className="btn-secondary min-h-[44px] text-sm"
          >
            Back to My Patients
          </button>
          <button
            type="button"
            onClick={() => loadPatient()}
            className="btn-primary min-h-[44px] text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    )
  }

  const base = `/doctor/patients/${patient._id}`

  const tabs = [
    { to: `${base}/overview`, label: 'Overview', icon: User },
    { to: `${base}/scans`, label: 'Scans', icon: ScanLine },
    { to: `${base}/records`, label: 'Medical Records', icon: Activity },
    { to: `${base}/reports`, label: 'Reports', icon: FileText },
  ]

  return (
    <div className="flex flex-col">
      {/* Compact Sticky Identity Header + Breadcrumbs */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E8EDE5] px-4 sm:px-6 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <nav className="flex items-center gap-1 text-xs text-text-muted mb-1" aria-label="Breadcrumb">
              <button
                type="button"
                onClick={() => navigate('/doctor/my-patients')}
                className="hover:text-forest font-medium"
              >
                My Patients
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-forest font-semibold truncate">{patient.name}</span>
            </nav>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-forest">{patient.name}</h2>
              <span className="badge badge-sage font-mono text-xs">{patient.patientId}</span>
              <span
                className={`badge text-xs ${
                  patient.status === 'Critical'
                    ? 'badge-red'
                    : patient.status === 'Admitted'
                      ? 'badge-amber'
                      : patient.status === 'Discharged'
                        ? 'badge-gray'
                        : 'badge-green'
                }`}
              >
                {patient.status}
              </span>
              <span className="text-xs text-text-secondary">
                {patient.age} yrs · {patient.gender}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NavLink
              to={`${base}/scans/new`}
              className="btn-primary min-h-[40px] text-xs font-semibold px-3.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload X-ray</span>
            </NavLink>
          </div>
        </div>

        {/* Sub-route Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-sage-600 text-white shadow-sm'
                    : 'bg-warm-100 text-text-secondary hover:bg-sage-100 hover:text-forest'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </div>

      {/* Contextual Tab Content */}
      <div className="flex-1 min-w-0">
        <Outlet context={{ patient, refreshPatient: () => loadPatient() }} />
      </div>
    </div>
  )
}
