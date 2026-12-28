import { useEffect, useState, useCallback } from 'react'
import { useLocation, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  Plus, AlertCircle, Eye, Edit2, Check,
  RefreshCw, Share2, Lock,
} from 'lucide-react'
import { reportsApi, patientsApi, scansApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function DoctorReports() {
  const outletCtx = useOutletContext() || {}
  const boundPatient = outletCtx.patient || null
  const params = useParams()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const preselectedScanParam = searchParams.get('scanId') || ''
  const autoOpenNew = location.pathname.endsWith('/reports/new')

  const [reports, setReports] = useState([])
  const [patientOptions, setPatientOptions] = useState([])
  const [patientScans, setPatientScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [showEditorModal, setShowEditorModal] = useState(false)
  const [editingReport, setEditingReport] = useState(null)
  const [viewingReport, setViewingReport] = useState(null)
  const [finalizeTarget, setFinalizeTarget] = useState(null)
  const [releaseOnFinalize, setReleaseOnFinalize] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState({
    patientId: boundPatient?._id || params.patientId || '',
    scanId: preselectedScanParam || '',
    clinicalFindings: '',
    impression: '',
    recommendations: '',
    additionalNotes: '',
  })

  usePageHeader(
    boundPatient ? `Reports · ${boundPatient.name}` : 'Diagnostic Reports',
    boundPatient ? `/doctor/patients/${boundPatient._id}/overview` : null,
    <button
      type="button"
      onClick={() => openCreateModal()}
      className="btn-primary min-h-[40px] text-xs font-semibold px-3.5"
    >
      <Plus className="w-4 h-4" />
      <span>New Draft Report</span>
    </button>
  )

  const fetchReports = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    setReports([])
    try {
      const res = await reportsApi.list(
        {
          limit: 50,
          ...(boundPatient?._id && { patientId: boundPatient._id }),
        },
        { signal }
      )
      if (!signal?.aborted) {
        setReports(res.data?.reports || [])
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setError(err.response?.data?.message || 'Unable to load diagnostic reports.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [boundPatient?._id])

  useEffect(() => {
    const controller = new AbortController()
    fetchReports(controller.signal)

    if (!boundPatient) {
      patientsApi
        .list({ limit: 50 }, { signal: controller.signal })
        .then((res) => {
          if (!controller.signal.aborted) setPatientOptions(res.data?.patients || [])
        })
        .catch(() => {})
    }
    return () => controller.abort()
  }, [fetchReports, boundPatient])

  // Load scans strictly restricted to the currently chosen patient in the modal
  useEffect(() => {
    const targetPatientId = form.patientId
    if (!targetPatientId) {
      setPatientScans([])
      return undefined
    }
    const controller = new AbortController()
    setPatientScans([])
    scansApi
      .list({ patientId: targetPatientId, limit: 50 }, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setPatientScans(res.data?.scans || [])
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setPatientScans([])
      })
    return () => controller.abort()
  }, [form.patientId])

  const openCreateModal = useCallback(() => {
    setEditingReport(null)
    setFeedback(null)
    setForm({
      patientId: boundPatient?._id || params.patientId || '',
      scanId: preselectedScanParam || '',
      clinicalFindings: '',
      impression: '',
      recommendations: '',
      additionalNotes: '',
    })
    setShowEditorModal(true)
  }, [boundPatient?._id, params.patientId, preselectedScanParam])

  useEffect(() => {
    if (autoOpenNew) openCreateModal()
  }, [autoOpenNew, openCreateModal])

  const openEditModal = (rep) => {
    setEditingReport(rep)
    setFeedback(null)
    setForm({
      patientId: rep.patient?._id || '',
      scanId: rep.scan?._id || '',
      clinicalFindings: rep.clinicalFindings || '',
      impression: rep.impression || '',
      recommendations: rep.recommendations || '',
      additionalNotes: rep.additionalNotes || '',
    })
    setShowEditorModal(true)
  }

  const handleSaveDraft = async (e) => {
    e.preventDefault()
    setFeedback(null)

    if (!form.patientId) {
      setFeedback({ type: 'error', text: 'Please select a patient before saving.' })
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        patientId: form.patientId,
        scanId: form.scanId || null,
        clinicalFindings: form.clinicalFindings,
        impression: form.impression,
        recommendations: form.recommendations,
        additionalNotes: form.additionalNotes,
        status: 'DRAFT',
        patientCanView: false,
      }
      if (editingReport) {
        await reportsApi.update(editingReport._id, payload)
        setFeedback({ type: 'success', text: 'Draft report updated.' })
      } else {
        await reportsApi.create(payload)
        setFeedback({ type: 'success', text: 'Draft report saved.' })
      }
      setShowEditorModal(false)
      fetchReports()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save report draft.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const openFinalizeConfirmation = (rep) => {
    setFinalizeTarget(rep)
    setReleaseOnFinalize(false)
  }

  const confirmFinalize = async () => {
    if (!finalizeTarget) return
    setSubmitting(true)
    setFeedback(null)
    try {
      const res = await reportsApi.finalize(finalizeTarget._id, {
        patientCanView: releaseOnFinalize,
      })
      if (res.data?.success) {
        setFeedback({
          type: 'success',
          text: releaseOnFinalize
            ? 'Report finalized and released to patient.'
            : 'Report finalized and kept private in clinical chart.',
        })
        setFinalizeTarget(null)
        fetchReports()
        window.dispatchEvent(new Event('notifications:updated'))
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to finalize report.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleReleaseToPatient = async (rep) => {
    if (!window.confirm(`Share finalized report for ${rep.patient?.name} (${rep.patient?.patientId}) with the patient?`)) {
      return
    }
    setFeedback(null)
    try {
      const res = await reportsApi.release(rep._id)
      if (res.data?.success) {
        setFeedback({ type: 'success', text: 'Finalized report released to patient.' })
        fetchReports()
        window.dispatchEvent(new Event('notifications:updated'))
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to share report with patient.',
      })
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest">
            {boundPatient ? `Reports for ${boundPatient.name}` : 'Diagnostic Reports'}
          </h2>
          <p className="text-sm text-text-secondary">
            Save drafts, finalize signed reports, and explicitly control release to patients.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchReports()} className="btn-secondary min-h-[40px] btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary min-h-[40px] btn-sm">
            <Plus className="w-4 h-4" />
            <span>New Draft Report</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-pale-green border border-sage-200 text-forest'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => fetchReports()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-text-muted">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-text-muted">
            No diagnostic reports drafted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Linked Study</th>
                  <th>Impression</th>
                  <th>Status</th>
                  <th>Patient Visibility</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep._id}>
                    <td>
                      <p className="font-semibold text-forest text-sm">{rep.patient?.name || '—'}</p>
                      <p className="text-xs text-text-muted font-mono">{rep.patient?.patientId || '—'}</p>
                    </td>
                    <td>
                      {rep.scan ? (
                        <div>
                          <p className="font-mono text-xs text-forest truncate max-w-[160px]">
                            {rep.scan.originalFilename}
                          </p>
                          <p className="text-xs text-text-muted">
                            {new Date(rep.scan.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-text-muted">Chart-level report</span>
                      )}
                    </td>
                    <td className="max-w-xs">
                      <p className="text-sm text-forest truncate">{rep.impression || 'Draft in progress...'}</p>
                    </td>
                    <td>
                      <span className={`badge text-xs ${rep.status === 'FINALIZED' ? 'badge-green' : 'badge-amber'}`}>
                        {rep.status}
                      </span>
                    </td>
                    <td>
                      <span className={`badge text-xs ${rep.patientCanView ? 'badge-blue' : 'badge-gray'}`}>
                        {rep.patientCanView ? 'Released to patient' : 'Private'}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingReport(rep)}
                          className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        {rep.status === 'DRAFT' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(rep)}
                              className="btn-sm btn-secondary min-h-[38px] text-xs px-3"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openFinalizeConfirmation(rep)}
                              className="btn-sm btn-primary min-h-[38px] text-xs px-3"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Finalize</span>
                            </button>
                          </>
                        )}
                        {rep.status === 'FINALIZED' && !rep.patientCanView && (
                          <button
                            type="button"
                            onClick={() => handleReleaseToPatient(rep)}
                            className="btn-sm btn-primary min-h-[38px] text-xs px-3"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share with patient</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Report Modal */}
      <AccessibleModal
        isOpen={Boolean(viewingReport)}
        onClose={() => setViewingReport(null)}
        title="Diagnostic Report"
        subtitle={
          viewingReport
            ? `${viewingReport.patient?.name} (${viewingReport.patient?.patientId}) · ${viewingReport.status}`
            : ''
        }
        maxWidth="max-w-2xl"
        footer={
          <button type="button" onClick={() => setViewingReport(null)} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {viewingReport && (
          <div className="space-y-4 text-sm">
            <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <p>
                <span className="text-text-muted">Study: </span>
                <span className="font-mono font-semibold text-forest">
                  {viewingReport.scan?.originalFilename || 'No specific scan linked'}
                </span>
              </p>
              <p>
                <span className="text-text-muted">Visibility: </span>
                <span className="font-semibold text-forest">
                  {viewingReport.patientCanView ? 'Released to patient' : 'Private to clinical chart'}
                </span>
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Clinical Findings</h4>
              <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                {viewingReport.clinicalFindings || 'None entered'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Diagnostic Impression</h4>
              <p className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-forest font-medium whitespace-pre-line">
                {viewingReport.impression || 'None entered'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Recommendations</h4>
              <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                {viewingReport.recommendations || 'None entered'}
              </p>
            </div>
          </div>
        )}
      </AccessibleModal>

      {/* Draft Create/Edit Modal */}
      <AccessibleModal
        isOpen={showEditorModal}
        onClose={() => setShowEditorModal(false)}
        title={editingReport ? 'Edit Draft Report' : 'New Draft Report'}
        subtitle="Reports save as private drafts first. Release to patient happens intentionally upon signing."
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowEditorModal(false)}
              className="btn-secondary min-h-[44px] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="report-draft-form"
              disabled={submitting || !form.patientId}
              className="btn-primary min-h-[44px] text-sm"
            >
              {submitting ? 'Saving...' : 'Save draft'}
            </button>
          </>
        }
      >
        <form id="report-draft-form" onSubmit={handleSaveDraft} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="input-label">Patient *</label>
              <select
                value={form.patientId}
                disabled={Boolean(boundPatient) || Boolean(editingReport)}
                onChange={(e) => setForm({ ...form, patientId: e.target.value, scanId: '' })}
                required
              >
                <option value="">-- Choose authorized patient --</option>
                {boundPatient && (
                  <option value={boundPatient._id}>
                    {boundPatient.name} ({boundPatient.patientId})
                  </option>
                )}
                {patientOptions.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.patientId})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="input-label">Study (Restricted to Selected Patient)</label>
              <select
                value={form.scanId}
                disabled={!form.patientId}
                onChange={(e) => setForm({ ...form, scanId: e.target.value })}
              >
                <option value="">-- Optional: Select Study --</option>
                {patientScans.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.originalFilename} ({new Date(s.createdAt).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="input-label">Clinical Findings *</label>
            <textarea
              rows={3}
              required
              placeholder="Objective radiographic observations..."
              value={form.clinicalFindings}
              onChange={(e) => setForm({ ...form, clinicalFindings: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Diagnostic Impression *</label>
            <textarea
              rows={2}
              required
              placeholder="Clinical summary and primary differential..."
              value={form.impression}
              onChange={(e) => setForm({ ...form, impression: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Recommendations</label>
            <textarea
              rows={2}
              placeholder="Suggested follow-up or clinical management..."
              value={form.recommendations}
              onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
            />
          </div>
        </form>
      </AccessibleModal>

      {/* Explicit Finalize & Visibility Confirmation Modal */}
      <AccessibleModal
        isOpen={Boolean(finalizeTarget)}
        onClose={() => setFinalizeTarget(null)}
        title="Confirm Diagnostic Report Sign-Off"
        subtitle="Finalized reports cannot be edited afterwards."
        footer={
          <>
            <button
              type="button"
              onClick={() => setFinalizeTarget(null)}
              className="btn-secondary min-h-[44px] text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={confirmFinalize}
              className="btn-primary min-h-[44px] text-sm"
            >
              {submitting
                ? 'Finalizing...'
                : releaseOnFinalize
                  ? 'Finalize & Share with Patient'
                  : 'Finalize & Keep Private'}
            </button>
          </>
        }
      >
        {finalizeTarget && (
          <div className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 space-y-1 text-xs">
              <p>
                <span className="text-text-muted">Patient: </span>
                <strong className="text-forest">
                  {finalizeTarget.patient?.name} ({finalizeTarget.patient?.patientId})
                </strong>
              </p>
              <p>
                <span className="text-text-muted">Linked Study Date: </span>
                <strong className="text-forest">
                  {finalizeTarget.scan?.createdAt
                    ? `${finalizeTarget.scan.originalFilename} (${new Date(finalizeTarget.scan.createdAt).toLocaleDateString()})`
                    : 'Chart-level report (no scan attached)'}
                </strong>
              </p>
              <p>
                <span className="text-text-muted">Impression: </span>
                <span className="text-forest">{finalizeTarget.impression || '—'}</span>
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-forest">Patient Visibility Upon Signing</p>
              <label className="flex items-start gap-3 p-3 rounded-xl border border-warm-300 cursor-pointer hover:bg-warm-50">
                <input
                  type="radio"
                  name="releaseMode"
                  checked={!releaseOnFinalize}
                  onChange={() => setReleaseOnFinalize(false)}
                  className="mt-1"
                />
                <div className="text-xs">
                  <p className="font-bold text-forest flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-text-muted" />
                    <span>Keep private in clinical chart</span>
                  </p>
                  <p className="text-text-secondary mt-0.5">
                    Signs the report without notifying or showing it to the patient yet. You can share it later.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-warm-300 cursor-pointer hover:bg-warm-50">
                <input
                  type="radio"
                  name="releaseMode"
                  checked={releaseOnFinalize}
                  onChange={() => setReleaseOnFinalize(true)}
                  className="mt-1"
                />
                <div className="text-xs">
                  <p className="font-bold text-forest flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-sage-600" />
                    <span>Share with patient immediately</span>
                  </p>
                  <p className="text-text-secondary mt-0.5">
                    Makes this finalized report visible in the patient portal and sends them a notification.
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
