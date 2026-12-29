import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  FileImage, Eye, FileText, RefreshCw, AlertCircle, Upload,
} from 'lucide-react'
import { scansApi, reportsApi, predictionsApi, getApiErrorMessage } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AuthenticatedScanThumb from '../../components/common/AuthenticatedScanThumb'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function MyXrayResults() {
  usePageHeader(
    'My X-rays & Reports',
    null,
    <Link to="/patient/upload-xray" className="btn-primary min-h-[40px] text-xs px-3.5">
      <Upload className="w-3.5 h-3.5" />
      <span>Upload X-ray</span>
    </Link>
  )

  const [scans, setScans] = useState([])
  const [reports, setReports] = useState([])
  const [aiConfigured, setAiConfigured] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedReport, setSelectedReport] = useState(null)

  const fetchResults = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const [scansRes, reportsRes, statusRes] = await Promise.all([
        scansApi.list({ limit: 50 }, { signal }),
        reportsApi.list({ limit: 50 }, { signal }),
        predictionsApi.status({ signal }).catch(() => null),
      ])
      if (signal?.aborted) return
      setScans(scansRes.data?.scans || [])
      setReports(reportsRes.data?.reports || [])
      if (statusRes?.data) {
        setAiConfigured(Boolean(statusRes.data.densenetConfigured))
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setScans([])
      setReports([])
      setError(getApiErrorMessage(err, 'Unable to load your X-rays and diagnostic reports.'))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchResults(controller.signal)
    return () => controller.abort()
  }, [fetchResults])

  const getScanStatusText = (scan) => {
    if (scan.reviewStatus === 'reviewed') {
      return { label: 'Doctor Report Released', cls: 'badge-green' }
    }
    if (scan.visibility === 'shared_with_doctor') {
      return {
        label: scan.sharedWithDoctor?.name
          ? `Shared with ${scan.sharedWithDoctor.name}`
          : 'Shared for Review',
        cls: 'badge-amber',
      }
    }
    return { label: 'Private (Not Shared)', cls: 'badge-gray' }
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl animate-fade-in">
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => fetchResults()} className="btn-secondary min-h-[38px] text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Signed & Released Physician Reports */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-forest text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-sage-600" />
            <span>Signed Physician Reports ({reports.length})</span>
          </h2>
          <button type="button" onClick={() => fetchResults()} className="btn-secondary btn-sm min-h-[38px]">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {loading ? (
          <div className="card p-6 text-center text-text-muted text-sm bg-white border border-warm-300">
            Loading reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="card p-6 text-center text-text-secondary text-sm bg-white border border-warm-300">
            No physician-released reports yet. Reports appear here only after your doctor signs and shares them with you.
          </div>
        ) : (
          reports.map((rep) => (
            <div key={rep._id} className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-forest text-sm">
                    Report by {rep.doctor?.name || 'Attending Physician'}
                  </h3>
                  <p className="text-xs text-text-secondary">
                    {rep.doctor?.department || 'Pulmonology'} · Released{' '}
                    {new Date(rep.finalizedAt || rep.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="badge badge-green text-xs">Signed Doctor Report</span>
              </div>

              <div className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-sm">
                <span className="font-bold text-forest block text-xs mb-1">Impression:</span>
                <p className="text-forest leading-relaxed">{rep.impression || 'See full report details.'}</p>
              </div>

              <div className="flex justify-end pt-2 border-t border-warm-200">
                <button
                  type="button"
                  onClick={() => setSelectedReport(rep)}
                  className="btn-outline min-h-[40px] btn-sm text-xs px-3.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Full Report</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Patient's Uploaded Chest X-rays */}
      <div className="space-y-3 pt-2">
        <h2 className="font-bold text-forest text-base flex items-center gap-2">
          <FileImage className="w-4 h-4 text-sage-600" />
          <span>My Chest X-rays ({scans.length})</span>
        </h2>

        {loading ? (
          <div className="card p-6 text-center text-text-muted text-sm bg-white border border-warm-300">
            Loading X-rays...
          </div>
        ) : scans.length === 0 ? (
          <div className="card p-10 text-center space-y-3 bg-white border border-warm-300">
            <p className="text-sm text-text-secondary">You have not uploaded any chest X-rays yet.</p>
            <Link to="/patient/upload-xray" className="btn-primary min-h-[44px] inline-flex text-sm">
              <Upload className="w-4 h-4" />
              <span>Upload X-ray</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scans.map((scan) => {
              const statusMeta = getScanStatusText(scan)
              return (
                <div key={scan._id} className="card p-4 bg-white border border-warm-300 shadow-card space-y-3">
                  <AuthenticatedScanThumb scan={scan} />
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-mono text-xs font-semibold text-forest break-all">
                        {scan.originalFilename}
                      </p>
                      <span className={`badge ${statusMeta.cls} text-xs flex-shrink-0`}>{statusMeta.label}</span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      Uploaded {new Date(scan.createdAt).toLocaleDateString()} · Preliminary AI:{' '}
                      {scan.prediction?.processedAt
                        ? 'Complete'
                        : scan.inferenceStatus === 'failed'
                          ? 'Failed'
                          : scan.inferenceStatus === 'unavailable'
                            ? 'Unavailable'
                            : aiConfigured === true
                              ? 'Not Run'
                              : 'Not Configured'}
                    </p>
                    <div className="pt-2">
                      <Link
                        to={`/patient/scans/${scan._id}`}
                        className="btn-secondary min-h-[40px] w-full justify-center text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open Study Details</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Report Detail Modal */}
      <AccessibleModal
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Signed Physician Diagnostic Report"
        subtitle={
          selectedReport
            ? `${selectedReport.doctor?.name || 'Attending Physician'} · ${new Date(
                selectedReport.finalizedAt || selectedReport.createdAt
              ).toLocaleString()}`
            : ''
        }
        maxWidth="max-w-xl"
        footer={
          <button type="button" onClick={() => setSelectedReport(null)} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {selectedReport && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Clinical Findings</h4>
              <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                {selectedReport.clinicalFindings || 'No findings reported.'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Diagnostic Impression</h4>
              <p className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-forest font-medium whitespace-pre-line">
                {selectedReport.impression || '—'}
              </p>
            </div>
            {selectedReport.recommendations && (
              <div>
                <h4 className="text-xs font-bold text-forest mb-1">Recommendations</h4>
                <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                  {selectedReport.recommendations}
                </p>
              </div>
            )}
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
