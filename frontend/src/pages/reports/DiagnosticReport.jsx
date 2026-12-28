import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  FileText, AlertCircle, ArrowLeft, Loader2, ShieldAlert,
} from 'lucide-react'
import { reportsApi } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function DiagnosticReport() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isDoctor, isPatient } = useAuth()

  const backPath = isDoctor
    ? '/doctor/reports'
    : isPatient
      ? '/patient/my-results'
      : '/admin/reports'

  usePageHeader('Diagnostic Report', backPath)

  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!id) {
      setError({ status: 400, message: 'No report ID specified.' })
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    setReport(null)

    reportsApi
      .get(id, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setReport(res.data?.report || null)
        }
      })
      .catch((err) => {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
        setError({
          status: err.response?.status || 500,
          message: err.response?.data?.message || 'Unable to load diagnostic report.',
        })
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
        <p className="text-sm text-text-secondary">Loading report...</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="p-6 max-w-md mx-auto my-8 card bg-white border border-warm-300 p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          {error?.status === 403 ? <ShieldAlert className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
        </div>
        <h2 className="text-lg font-bold text-forest">
          {error?.status === 403 ? 'Access Restricted' : 'Report Unavailable'}
        </h2>
        <p className="text-sm text-text-secondary">{error?.message || 'Report not found.'}</p>
        <button type="button" onClick={() => navigate(backPath)} className="btn-primary min-h-[44px] w-full justify-center text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Reports</span>
        </button>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5 animate-fade-in">
      <div className="card p-6 bg-white border border-warm-300 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-warm-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sage-100 text-sage-600 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-forest">Formal Diagnostic Report</h2>
              <p className="text-xs text-text-secondary">
                {report.patient?.name} ({report.patient?.patientId}) · Author: {report.doctor?.name || 'Physician'}
              </p>
            </div>
          </div>
          <span className={`badge text-xs ${report.status === 'FINALIZED' ? 'badge-green' : 'badge-amber'}`}>
            {report.status}
          </span>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <h3 className="text-xs font-bold text-forest mb-1">Clinical Findings</h3>
            <p className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 text-text-secondary whitespace-pre-line">
              {report.clinicalFindings || 'None entered'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-forest mb-1">Diagnostic Impression</h3>
            <p className="p-3.5 rounded-xl bg-sage-50 border border-sage-200 text-forest font-medium whitespace-pre-line">
              {report.impression || 'None entered'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-forest mb-1">Recommendations</h3>
            <p className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 text-text-secondary whitespace-pre-line">
              {report.recommendations || 'None entered'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
