import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  RefreshCw, Stethoscope, ArrowRight, FileText, AlertCircle, Upload,
} from 'lucide-react'
import { examinationRequestsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function MyExaminationRequests() {
  usePageHeader('My Requests', '/patient/home', (
    <Link to="/patient/find-doctors" className="btn-primary min-h-[40px] text-xs px-3.5">
      Find a Doctor
    </Link>
  ))

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchRequests = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const res = await examinationRequestsApi.list({ limit: 50 }, { signal })
      if (signal?.aborted) return
      setRequests(res.data?.requests || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setRequests([])
      setError(err.response?.data?.message || 'Unable to load your examination requests.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchRequests(controller.signal)
    return () => controller.abort()
  }, [fetchRequests])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return <span className="badge badge-amber text-xs">PENDING</span>
      case 'ACCEPTED':
        return <span className="badge badge-green text-xs">ACCEPTED</span>
      case 'REJECTED':
        return <span className="badge badge-red text-xs">REJECTED</span>
      case 'COMPLETED':
        return <span className="badge badge-sage text-xs">COMPLETED</span>
      default:
        return <span className="badge badge-gray text-xs">{status}</span>
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-4xl animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest">Consultation Requests</h2>
          <p className="text-sm text-text-secondary">
            Track requests sent to doctors (Pending → Accepted / Rejected → Completed)
          </p>
        </div>

        <button type="button" onClick={() => fetchRequests()} className="btn-secondary min-h-[40px] btn-sm">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => fetchRequests()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="card p-8 text-center text-text-muted text-sm bg-white border border-warm-300">
            Loading your requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="card p-8 text-center text-text-secondary text-sm bg-white border border-warm-300 space-y-3">
            <p>You have not submitted any examination requests yet.</p>
            <Link to="/patient/find-doctors" className="btn-primary min-h-[44px] inline-flex text-xs">
              Find a Doctor
            </Link>
          </div>
        ) : (
          requests.map((req) => (
            <div key={req._id} className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-forest text-sm">{req.doctor?.name || 'Doctor'}</h3>
                    <p className="text-xs text-text-secondary">
                      {req.doctor?.department || 'Pulmonology'}
                      {req.doctor?.specialization ? ` · ${req.doctor.specialization}` : ''}
                    </p>
                  </div>
                </div>
                {getStatusBadge(req.status)}
              </div>

              <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-sm">
                <span className="font-semibold text-forest block text-xs mb-1">Your Reason:</span>
                <p className="text-text-secondary leading-relaxed">{req.reason}</p>
              </div>

              {req.doctorNotes && (
                <div className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-sm">
                  <span className="font-semibold text-forest block text-xs mb-1">Physician Note:</span>
                  <p className="text-forest leading-relaxed">{req.doctorNotes}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-warm-200 text-xs">
                <span className="text-text-muted">
                  Submitted {new Date(req.createdAt).toLocaleDateString()}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {req.status === 'ACCEPTED' && (
                    <Link
                      to={`/patient/upload-xray?requestId=${req._id}`}
                      className="btn-primary min-h-[40px] btn-sm text-xs px-3.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{req.scanId ? 'Replace / Add X-ray' : 'Upload or Attach X-ray'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}

                  {req.scanId?._id && (
                    <Link
                      to={`/patient/scans/${req.scanId._id}`}
                      className="btn-secondary min-h-[40px] btn-sm text-xs px-3.5"
                    >
                      <span>View Shared Study</span>
                    </Link>
                  )}

                  {req.status === 'COMPLETED' && (
                    <Link
                      to="/patient/my-results"
                      className="btn-outline min-h-[40px] btn-sm text-xs px-3.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>My X-rays & Reports</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
