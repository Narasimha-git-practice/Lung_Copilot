import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, ScanLine, AlertTriangle, Clock, Stethoscope,
  Plus, CheckCircle2, Eye, ClipboardList, RefreshCw, AlertCircle,
} from 'lucide-react'
import { patientsApi, scansApi, examinationRequestsApi } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function DoctorDashboard() {
  const { user } = useAuth()
  usePageHeader(
    'Physician Dashboard',
    null,
    <Link
      to="/doctor/upload-xray"
      className="btn-primary min-h-[40px] text-xs font-semibold px-3.5 shadow-sm"
    >
      <Plus className="w-4 h-4" />
      <span>Upload X-ray</span>
    </Link>
  )

  const [stats, setStats] = useState({
    assignedPatients: 0,
    pendingRequests: 0,
    completedExaminations: 0,
    criticalCases: 0,
    totalScans: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [recentScans, setRecentScans] = useState([])
  const [pendingRequests, setPendingRequests] = useState([])

  const loadDashboard = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const [pRes, sRes, pendingRes, completedRes, criticalRes] = await Promise.all([
        patientsApi.list({ limit: 5 }, { signal }),
        scansApi.list({ limit: 5 }, { signal }),
        examinationRequestsApi.list({ status: 'PENDING', limit: 3 }, { signal }),
        examinationRequestsApi.list({ status: 'COMPLETED', limit: 1 }, { signal }),
        patientsApi.list({ status: 'Critical', limit: 1 }, { signal }),
      ])

      if (signal?.aborted) return

      setStats({
        assignedPatients: pRes.data?.total ?? 0,
        pendingRequests: pendingRes.data?.total ?? 0,
        completedExaminations: completedRes.data?.total ?? 0,
        criticalCases: criticalRes.data?.total ?? 0,
        totalScans: sRes.data?.total ?? 0,
      })
      setRecentScans(sRes.data?.scans || [])
      setPendingRequests(pendingRes.data?.requests || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Failed to load physician dashboard data.'
      )
      setRecentScans([])
      setPendingRequests([])
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadDashboard(controller.signal)
    return () => controller.abort()
  }, [loadDashboard])

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Welcome Summary */}
      <div className="card p-5 bg-white border border-warm-300 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 border border-sage-200 flex-shrink-0">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-forest truncate">
              {user?.name || 'Attending Physician'}
            </h2>
            <p className="text-sm text-text-secondary mt-0.5">
              {user?.department || 'Pulmonology'} · {loading ? 'Checking queue...' : `${stats.pendingRequests} pending consultation request(s)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadDashboard()}
            className="btn-secondary min-h-[44px] text-sm px-3.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link to="/doctor/patient-requests" className="btn-primary min-h-[44px] text-sm px-4">
            <ClipboardList className="w-4 h-4" />
            <span>Requests ({stats.pendingRequests})</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => loadDashboard()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Real Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 bg-white border border-warm-300 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary">Authorized Patients</span>
            <div className="w-9 h-9 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-forest mt-2">{loading ? '—' : stats.assignedPatients}</p>
          <p className="text-xs text-text-secondary mt-1">Assigned or accepted charts</p>
        </div>

        <div className="card p-5 bg-white border border-warm-300 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary">Pending Requests</span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center text-amber-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">{loading ? '—' : stats.pendingRequests}</p>
          <p className="text-xs text-text-secondary mt-1">Awaiting accept or decline</p>
        </div>

        <div className="card p-5 bg-white border border-warm-300 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary">Critical Cases</span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-2">{loading ? '—' : stats.criticalCases}</p>
          <p className="text-xs text-text-secondary mt-1">Flagged critical in chart</p>
        </div>

        <div className="card p-5 bg-white border border-warm-300 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary">Completed Exams</span>
            <div className="w-9 h-9 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-forest mt-2">{loading ? '—' : stats.completedExaminations}</p>
          <p className="text-xs text-text-secondary mt-1">{stats.totalScans} authorized scan(s)</p>
        </div>
      </div>

      {/* 2 Columns: Pending Requests & Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 card p-5 bg-white border border-warm-300 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-forest flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-sage-600" />
                <span>Pending Examination Requests</span>
              </h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Consultation requests sent directly to you
              </p>
            </div>
            <Link to="/doctor/patient-requests" className="text-xs font-semibold text-sage-600 hover:text-sage-700">
              View All
            </Link>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="p-6 text-center text-text-muted text-sm bg-warm-50 rounded-xl">
                Loading requests...
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="p-6 text-center text-text-muted text-sm bg-warm-50 rounded-xl">
                No pending examination requests.
              </div>
            ) : (
              pendingRequests.map((req) => (
                <div key={req._id} className="p-4 rounded-xl border border-warm-200 bg-warm-50/50 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-forest text-sm truncate">
                        {req.patient?.name || 'Patient'}
                        {req.patientProfile?.patientId && (
                          <span className="ml-2 font-mono text-xs text-text-muted">
                            ({req.patientProfile.patientId})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-text-muted truncate">{req.patient?.email}</p>
                    </div>
                    <span className="badge badge-amber text-xs">PENDING</span>
                  </div>
                  <p className="text-sm text-text-secondary line-clamp-2">{req.reason}</p>
                  <div className="flex justify-end pt-2 border-t border-warm-200">
                    <Link to="/doctor/patient-requests" className="btn-sm btn-primary min-h-[38px] text-xs px-3">
                      Respond in Requests
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 card p-5 bg-white border border-warm-300 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-forest flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-sage-600" />
                <span>Recent Radiographs</span>
              </h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Open a study directly in the authenticated viewer
              </p>
            </div>
            <Link to="/doctor/scan-history" className="text-xs font-semibold text-sage-600 hover:text-sage-700">
              Review Queue
            </Link>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="p-6 text-center text-text-muted text-sm bg-warm-50 rounded-xl">
                Loading scans...
              </div>
            ) : recentScans.length === 0 ? (
              <div className="p-6 text-center text-text-muted text-sm bg-warm-50 rounded-xl">
                No radiographs uploaded for your authorized patients yet.
              </div>
            ) : (
              recentScans.map((scan) => {
                const patientMongoId = scan.patientId?._id || scan.patientId
                const directStudyPath = patientMongoId
                  ? `/doctor/patients/${patientMongoId}/scans/${scan._id}`
                  : `/scans/${scan._id}`
                return (
                  <div
                    key={scan._id}
                    className="p-3 rounded-xl border border-warm-200 flex flex-wrap items-center justify-between gap-3 hover:bg-warm-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0">
                        <ScanLine className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-forest text-sm truncate">
                          {scan.patientId?.name || 'Patient'}{' '}
                          {scan.patientId?.patientId && (
                            <span className="font-mono text-xs text-text-muted">({scan.patientId.patientId})</span>
                          )}
                        </p>
                        <p className="text-xs text-text-muted font-mono truncate">{scan.originalFilename}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="badge badge-sage text-xs">{scan.status}</span>
                      <Link to={directStudyPath} className="btn-sm btn-outline min-h-[38px] text-xs px-3">
                        <Eye className="w-3.5 h-3.5" />
                        <span>Review scan</span>
                      </Link>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
