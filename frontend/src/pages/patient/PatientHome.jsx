import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Upload, Search, FileImage, ClipboardList, ArrowRight,
  RefreshCw, AlertCircle, CheckCircle2, Clock,
} from 'lucide-react'
import { scansApi, examinationRequestsApi, reportsApi } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function PatientHome() {
  usePageHeader('Home')
  const { user } = useAuth()

  const [latestScan, setLatestScan] = useState(null)
  const [latestRequest, setLatestRequest] = useState(null)
  const [releasedReportsCount, setReleasedReportsCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadSummary = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const [sRes, rRes, repRes] = await Promise.all([
        scansApi.list({ limit: 1 }, { signal }),
        examinationRequestsApi.list({ limit: 1 }, { signal }),
        reportsApi.list({ limit: 1 }, { signal }),
      ])
      if (signal?.aborted) return
      setLatestScan(sRes.data?.scans?.[0] || null)
      setLatestRequest(rRes.data?.requests?.[0] || null)
      setReleasedReportsCount(repRes.data?.total ?? 0)
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setError(err.response?.data?.message || 'Unable to load your health summary.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadSummary(controller.signal)
    return () => controller.abort()
  }, [loadSummary])

  // Determine single clear next action for patient
  const getNextAction = () => {
    if (latestRequest?.status === 'ACCEPTED' && !latestRequest.scanId) {
      return {
        label: 'Upload X-ray for Accepted Consultation',
        to: `/patient/upload-xray?requestId=${latestRequest._id}`,
        desc: `Dr. ${latestRequest.doctor?.name || 'your physician'} accepted your consultation. Upload or attach a chest X-ray.`,
      }
    }
    if (!latestScan) {
      return {
        label: 'Upload Your First X-ray',
        to: '/patient/upload-xray',
        desc: 'Store a chest radiograph privately or share it once a physician accepts your consultation.',
      }
    }
    if (!latestRequest) {
      return {
        label: 'Find a Doctor',
        to: '/patient/find-doctors',
        desc: 'Send an examination request to an attending specialist to review your X-ray.',
      }
    }
    return {
      label: 'View My X-rays & Reports',
      to: '/patient/my-results',
      desc: `${releasedReportsCount} signed doctor report(s) available for your review.`,
    }
  }

  const nextAction = getNextAction()

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-6 animate-fade-in">
      {/* Greeting & Single Primary Next Action */}
      <div className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-forest">Welcome, {user?.name || 'Patient'}</h2>
            <p className="text-sm text-text-secondary mt-0.5">
              {user?.patientProfileId?.patientId
                ? `Chart ID: ${user.patientProfileId.patientId}`
                : 'Personal chest imaging and consultation portal'}
            </p>
          </div>
          <Link to="/patient/upload-xray" className="btn-primary min-h-[44px] text-sm font-semibold px-4">
            <Upload className="w-4 h-4" />
            <span>Upload X-ray</span>
          </Link>
        </div>

        {!loading && !error && (
          <div className="p-4 rounded-xl bg-sage-50 border border-sage-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-sage-800">Recommended Next Step</p>
              <p className="text-sm text-forest mt-0.5">{nextAction.desc}</p>
            </div>
            <Link to={nextAction.to} className="btn-primary min-h-[44px] text-sm px-4 flex-shrink-0 justify-center">
              <span>{nextAction.label}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => loadSummary()} className="btn-secondary min-h-[38px] text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Latest Scan & Latest Request Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 bg-white border border-warm-300 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-forest flex items-center gap-2">
              <FileImage className="w-4 h-4 text-sage-600" />
              <span>Latest Chest X-ray</span>
            </h3>
            <Link to="/patient/my-results" className="text-xs font-semibold text-sage-600 hover:underline">
              All X-rays & Reports
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-text-muted">Checking studies...</p>
          ) : latestScan ? (
            <div className="space-y-2 text-sm">
              <p className="font-mono text-xs font-semibold text-forest truncate">{latestScan.originalFilename}</p>
              <p className="text-xs text-text-secondary">
                Uploaded {new Date(latestScan.createdAt).toLocaleDateString()} ·{' '}
                {latestScan.visibility === 'private' ? 'Private' : 'Shared with doctor'}
              </p>
              <Link
                to={`/patient/scans/${latestScan._id}`}
                className="btn-outline min-h-[40px] btn-sm text-xs inline-flex"
              >
                Open Study
              </Link>
            </div>
          ) : (
            <p className="text-sm text-text-secondary">
              You have not uploaded any chest X-rays yet.
            </p>
          )}
        </div>

        <div className="card p-5 bg-white border border-warm-300 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-forest flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-sage-600" />
              <span>Consultation Status</span>
            </h3>
            <Link to="/patient/my-requests" className="text-xs font-semibold text-sage-600 hover:underline">
              All Requests
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-text-muted">Checking requests...</p>
          ) : latestRequest ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-forest">{latestRequest.doctor?.name || 'Physician'}</span>
                <span
                  className={`badge text-xs ${
                    latestRequest.status === 'ACCEPTED'
                      ? 'badge-green'
                      : latestRequest.status === 'PENDING'
                        ? 'badge-amber'
                        : latestRequest.status === 'COMPLETED'
                          ? 'badge-sage'
                          : 'badge-red'
                  }`}
                >
                  {latestRequest.status === 'COMPLETED' ? (
                    <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> COMPLETED</span>
                  ) : latestRequest.status === 'PENDING' ? (
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> PENDING</span>
                  ) : (
                    latestRequest.status
                  )}
                </span>
              </div>
              <p className="text-xs text-text-secondary line-clamp-2">{latestRequest.reason}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-text-secondary">No active doctor consultation requests.</p>
              <Link to="/patient/find-doctors" className="btn-secondary min-h-[40px] btn-sm text-xs inline-flex">
                <Search className="w-3.5 h-3.5" />
                <span>Find a Doctor</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
