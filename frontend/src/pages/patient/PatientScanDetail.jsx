import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Loader2, AlertCircle, Activity, RefreshCw, ShieldAlert, ArrowLeft,
  Stethoscope, FileText, CheckCircle2, Send, Eye,
} from 'lucide-react'
import {
  authApi,
  scansApi,
  predictionsApi,
  reportsApi,
  examinationRequestsApi,
  classifyClinicalAiError,
  getApiErrorMessage,
} from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'
import RadiographViewport from '../../components/scans/RadiographViewport'
import PredictionScoresCard from '../../components/scans/PredictionScoresCard'
import { SUPPORTED_DISEASES, getInferenceBadge } from '../../components/scans/scanConstants'

function fmtBytes(b) {
  if (!b) return '—'
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const PATIENT_REVIEW_BADGES = {
  reviewed: { label: 'Doctor Report Released', cls: 'badge-green' },
  pending_review: { label: 'Shared for Doctor Review', cls: 'badge-amber' },
  private: { label: 'Private (Not Shared)', cls: 'badge-gray' },
}

export default function PatientScanDetail() {
  const { id: scanId } = useParams()
  const navigate = useNavigate()

  const [scan, setScan] = useState(null)
  const [releasedReports, setReleasedReports] = useState([])
  const [acceptedRequests, setAcceptedRequests] = useState([])
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [predictionState, setPredictionState] = useState({
    loading: false,
    status: 'not_configured',
    data: null,
    supportedLabels: SUPPORTED_DISEASES,
    message: '',
    error: '',
    errorCategory: '',
  })

  const [gradcamConfigured, setGradcamConfigured] = useState(false)
  const [heatmaps, setHeatmaps] = useState([])
  const [selectedDisease, setSelectedDisease] = useState(SUPPORTED_DISEASES[0])
  const [generatingGradcam, setGeneratingGradcam] = useState(false)
  const [gradcamError, setGradcamError] = useState('')

  // Doctor review request modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [selectedExistingRequestId, setSelectedExistingRequestId] = useState('')
  const [reviewReason, setReviewReason] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewFeedback, setReviewFeedback] = useState(null)

  const [expandedReport, setExpandedReport] = useState(null)

  usePageHeader('My Chest X-ray Study', '/patient/my-results')

  const closeReviewModal = useCallback(() => {
    setReviewModalOpen(false)
  }, [])

  const closeReportModal = useCallback(() => {
    setExpandedReport(null)
  }, [])

  const loadStudy = useCallback(
    async (signal) => {
      setLoading(true)
      setLoadError(null)
      try {
        const [scanRes, statusRes, predRes, gradcamRes, reportsRes, reqsRes, docsRes] =
          await Promise.all([
            scansApi.get(scanId, { signal }),
            predictionsApi.status({ signal }).catch(() => null),
            predictionsApi.get(scanId, { signal }).catch((err) => ({ _err: err })),
            predictionsApi.getGradcamStatus(scanId, {}, { signal }).catch(() => null),
            reportsApi.list({ scanId, limit: 20 }, { signal }).catch(() => null),
            examinationRequestsApi.list({ limit: 50 }, { signal }).catch(() => null),
            authApi.listDoctors({}, { signal }).catch(() => null),
          ])

        if (signal?.aborted) return

        const scanDoc = scanRes.data.scan
        setScan(scanDoc)

        if (statusRes?.data) {
          setGradcamConfigured(Boolean(statusRes.data.gradcamConfigured))
        }

        if (predRes?._err) {
          const classified = classifyClinicalAiError(
            predRes._err,
            'Unable to reach prediction service.'
          )
          setPredictionState({
            loading: false,
            status: classified.category === 'request_validation' ? 'not_run' : 'unavailable',
            data: scanDoc.prediction?.processedAt ? scanDoc.prediction : null,
            supportedLabels: SUPPORTED_DISEASES,
            message: '',
            error: classified.message,
            errorCategory: classified.category,
          })
        } else {
          setPredictionState({
            loading: false,
            status: predRes.data?.status || 'not_configured',
            data: predRes.data?.prediction || null,
            supportedLabels: predRes.data?.supportedLabels || SUPPORTED_DISEASES,
            message: predRes.data?.message || '',
            error: predRes.data?.lastInferenceError || '',
            errorCategory: predRes.data?.errorCategory || '',
          })
          if (typeof predRes.data?.gradcamConfigured === 'boolean') {
            setGradcamConfigured(predRes.data.gradcamConfigured)
          }
        }

        const storedHeatmaps =
          gradcamRes?.data?.heatmaps || predRes?.data?.heatmaps || scanDoc.heatmaps || []
        setHeatmaps(storedHeatmaps)
        if (storedHeatmaps.length > 0 && !storedHeatmaps.some((h) => h.targetClass === selectedDisease)) {
          setSelectedDisease(storedHeatmaps[0].targetClass)
        }

        setReleasedReports(reportsRes?.data?.reports || [])
        const allRequests = reqsRes?.data?.requests || []
        setAcceptedRequests(allRequests.filter((r) => r.status === 'ACCEPTED'))

        const doctorList = docsRes?.data?.doctors || []
        setDoctors(doctorList)
        if (doctorList.length > 0 && !selectedDoctorId) {
          setSelectedDoctorId(doctorList[0]._id)
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
        setLoadError({
          status: err.response?.status || 500,
          message: getApiErrorMessage(err, 'Unable to load chest X-ray study.'),
        })
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [scanId] // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    const controller = new AbortController()
    if (scanId) loadStudy(controller.signal)
    return () => controller.abort()
  }, [scanId, loadStudy])

  const handleRunAnalysis = async () => {
    setPredictionState((prev) => ({ ...prev, loading: true, error: '', errorCategory: '' }))
    try {
      const res = await predictionsApi.run(scan._id)
      const nextStatus = res.data?.status || 'not_configured'
      setPredictionState({
        loading: false,
        status: nextStatus,
        data: res.data?.prediction || null,
        supportedLabels: res.data?.supportedLabels || SUPPORTED_DISEASES,
        message: res.data?.message || '',
        error: '',
        errorCategory: '',
      })
      if (nextStatus === 'complete') {
        loadStudy()
      }
    } catch (err) {
      const data = err.response?.data
      const preserved = data?.preservedPreviousPrediction ? data?.prediction : null
      const classified = classifyClinicalAiError(
        err,
        'Failed to run AI analysis for this X-ray.'
      )
      setPredictionState((prev) => ({
        ...prev,
        loading: false,
        status: preserved
          ? 'complete'
          : classified.category === 'request_validation'
            ? prev.status
            : data?.status || 'unavailable',
        data: preserved || prev.data,
        error: classified.message,
        errorCategory: classified.category,
      }))
    }
  }

  const handleGenerateGradcam = async (targetClass, force = false) => {
    if (!scan) return
    setGeneratingGradcam(true)
    setGradcamError('')
    try {
      const res = await predictionsApi.generateGradcam(scan._id, {
        targetClass,
        modelVersion: predictionState.data?.modelVersion || undefined,
        force,
      })
      if (res.data?.status === 'not_configured') {
        setGradcamError(res.data.message || 'Grad-CAM service is not configured.')
        return
      }
      if (Array.isArray(res.data?.heatmaps)) {
        setHeatmaps(res.data.heatmaps)
      } else {
        loadStudy()
      }
    } catch (err) {
      setGradcamError(getApiErrorMessage(err, `Failed to generate ${targetClass} heatmap.`))
    } finally {
      setGeneratingGradcam(false)
    }
  }

  const handleAttachExistingRequest = async () => {
    if (!selectedExistingRequestId || reviewSubmitting) return
    setReviewSubmitting(true)
    setReviewFeedback(null)
    try {
      const res = await examinationRequestsApi.attachScan(selectedExistingRequestId, scan._id)
      if (res.data?.success) {
        setReviewFeedback({
          type: 'success',
          text: 'Your chest X-ray has been shared with your accepted doctor consultation.',
        })
        setReviewModalOpen(false)
        loadStudy()
      }
    } catch (err) {
      setReviewFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to attach X-ray to consultation.'),
      })
    } finally {
      setReviewSubmitting(false)
    }
  }

  const handleCreateReviewRequest = async (e) => {
    e.preventDefault()
    if (!selectedDoctorId || reviewSubmitting) return
    if (reviewReason.trim().length < 10) {
      setReviewFeedback({
        type: 'error',
        text: 'Please describe your symptoms or question for the doctor (at least 10 characters).',
      })
      return
    }
    setReviewSubmitting(true)
    setReviewFeedback(null)
    try {
      const res = await examinationRequestsApi.create({
        doctorId: selectedDoctorId,
        reason: reviewReason.trim(),
        scanId: scan._id,
      })
      if (res.data?.success) {
        setReviewFeedback({
          type: 'success',
          text: 'Doctor review request submitted. Once the doctor accepts, they can inspect this X-ray.',
        })
        setReviewReason('')
        setReviewModalOpen(false)
        loadStudy()
      }
    } catch (err) {
      setReviewFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Failed to submit doctor review request.'),
      })
    } finally {
      setReviewSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
        <p className="text-sm text-text-secondary font-medium">Loading chest X-ray study...</p>
      </div>
    )
  }

  if (loadError || !scan) {
    return (
      <div className="p-6 max-w-lg mx-auto my-8 card bg-white border border-warm-300 p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-forest">
          {loadError?.status === 403 ? 'Access Denied' : 'Chest X-ray Study Not Found'}
        </h2>
        <p className="text-sm text-text-secondary">
          {loadError?.message || 'The requested study could not be loaded.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate('/patient/my-results')}
            className="btn-secondary min-h-[44px] text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My X-rays</span>
          </button>
        </div>
      </div>
    )
  }

  const aiBadge = getInferenceBadge(predictionState.status)
  const reviewMeta = PATIENT_REVIEW_BADGES[scan.reviewStatus] || PATIENT_REVIEW_BADGES.private

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 animate-fade-in">
      {/* Header Summary Card */}
      <div className="card p-4 sm:p-5 bg-white border border-warm-300 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Activity className="w-5 h-5 text-sage-600 mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-forest truncate">{scan.originalFilename}</p>
            <p className="text-xs text-text-secondary mt-0.5">
              Uploaded {fmtDate(scan.createdAt)} · {scan.mimeType} · {fmtBytes(scan.fileSize)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="badge badge-sage">Upload: Stored</span>
          <span className={`badge ${aiBadge.cls}`}>AI: {aiBadge.label}</span>
          <span className={`badge ${reviewMeta.cls}`}>Review: {reviewMeta.label}</span>
        </div>
      </div>

      {reviewFeedback && (
        <div
          className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
            reviewFeedback.type === 'success'
              ? 'bg-pale-green border border-sage-200 text-forest'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {reviewFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{reviewFeedback.text}</span>
        </div>
      )}

      {/* Main Split: Viewer + Preliminary AI + Review + Released Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <RadiographViewport
            scan={scan}
            scanId={scan._id}
            heatmaps={heatmaps}
            gradcamConfigured={gradcamConfigured}
            selectedDisease={selectedDisease}
            onSelectDisease={setSelectedDisease}
            onGenerateGradcam={handleGenerateGradcam}
            generatingGradcam={generatingGradcam}
            gradcamError={gradcamError}
            canGenerateGradcam
          />
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Preliminary AI Analysis */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card">
            <PredictionScoresCard
              predictionState={predictionState}
              onRunAnalysis={handleRunAnalysis}
              canRunAnalysis
              isPatientView
              selectedDisease={selectedDisease}
              onSelectDisease={setSelectedDisease}
            />
          </div>

          {/* Doctor Review & Consultation Status */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-sage-600" />
                <h2 className="text-sm font-bold text-forest">Doctor Review Status</h2>
              </div>
              <span className={`badge ${reviewMeta.cls} text-xs`}>{reviewMeta.label}</span>
            </div>

            {scan.sharedWithDoctor?.name && (
              <p className="text-xs text-text-secondary">
                Shared physician:{' '}
                <strong className="text-forest">{scan.sharedWithDoctor.name}</strong>
                {scan.sharedWithDoctor.department ? ` (${scan.sharedWithDoctor.department})` : ''}
              </p>
            )}

            {scan.examinationRequestId?.status === 'PENDING' && (
              <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                A consultation request referencing this X-ray is currently waiting for physician acceptance.
              </p>
            )}

            {scan.visibility !== 'shared_with_doctor' && !scan.examinationRequestId && (
              <div className="space-y-2.5">
                <p className="text-xs text-text-secondary leading-relaxed">
                  This radiograph is currently private to your account. Request a physician review to receive a formal diagnostic report.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReviewFeedback(null)
                    setReviewModalOpen(true)
                  }}
                  className="btn-primary min-h-[42px] w-full justify-center text-xs font-semibold"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>Request Doctor Review</span>
                </button>
              </div>
            )}

            {scan.visibility === 'shared_with_doctor' && releasedReports.length === 0 && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-xs text-text-secondary">
                  Shared with your doctor. Finalized reports will appear below once released.
                </p>
                <Link to="/patient/my-requests" className="btn-secondary btn-sm text-xs flex-shrink-0">
                  Track Request
                </Link>
              </div>
            )}
          </div>

          {/* Released Physician Reports */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-sage-600" />
                <h2 className="text-sm font-bold text-forest">
                  Released Physician Reports ({releasedReports.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => loadStudy()}
                className="btn-secondary btn-sm min-h-[34px] text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {releasedReports.length === 0 ? (
              <p className="text-xs text-text-secondary bg-warm-50 p-3 rounded-xl border border-warm-200 leading-relaxed">
                No signed physician reports have been released for this study yet. Only licensed doctors can author and approve diagnostic reports.
              </p>
            ) : (
              <div className="space-y-3">
                {releasedReports.map((rep) => (
                  <div key={rep._id} className="p-3.5 rounded-xl bg-sage-50 border border-sage-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-forest">
                        {rep.doctor?.name || 'Attending Physician'}
                      </span>
                      <span className="text-text-muted">
                        {new Date(rep.finalizedAt || rep.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-forest font-medium leading-relaxed">
                      {rep.impression || rep.clinicalFindings || 'See full diagnostic report.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpandedReport(rep)}
                      className="btn-outline btn-sm text-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Read Full Report</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Request Doctor Review Modal */}
      <AccessibleModal
        isOpen={reviewModalOpen}
        onClose={closeReviewModal}
        title="Request Doctor Review"
        subtitle={`Study: ${scan.originalFilename}`}
        footer={
          <button type="button" onClick={closeReviewModal} className="btn-secondary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        <div className="space-y-5">
          {acceptedRequests.length > 0 && (
            <div className="p-3.5 rounded-xl bg-sage-50 border border-sage-200 space-y-2.5">
              <p className="text-xs font-bold text-forest">
                Share with an Existing Accepted Consultation
              </p>
              <select
                value={selectedExistingRequestId}
                onChange={(e) => setSelectedExistingRequestId(e.target.value)}
                className="input text-xs min-h-[40px]"
              >
                <option value="">Select accepted doctor consultation...</option>
                {acceptedRequests.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.doctor?.name || 'Doctor'} ({r.doctor?.department || 'Pulmonology'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedExistingRequestId || reviewSubmitting}
                onClick={handleAttachExistingRequest}
                className="btn-primary min-h-[40px] text-xs w-full justify-center disabled:opacity-50"
              >
                {reviewSubmitting ? 'Sharing...' : 'Share X-ray with Selected Consultation'}
              </button>
            </div>
          )}

          <form onSubmit={handleCreateReviewRequest} className="space-y-3">
            <p className="text-xs font-bold text-forest">
              {acceptedRequests.length > 0
                ? 'Or Send a New Examination Request'
                : 'Select a Physician & Describe Symptoms'}
            </p>
            <div>
              <label htmlFor="review-doctor-select" className="input-label">
                Consulting Physician *
              </label>
              <select
                id="review-doctor-select"
                required
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="input text-sm min-h-[44px]"
              >
                {doctors.length === 0 ? (
                  <option value="">No active physicians available</option>
                ) : (
                  doctors.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.name} — {doc.department || 'Pulmonology'}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="review-reason-input" className="input-label">
                Symptoms / Question for Physician * (min 10 characters)
              </label>
              <textarea
                id="review-reason-input"
                rows={3}
                required
                minLength={10}
                placeholder="Describe your symptoms or specific concern about this chest X-ray..."
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={reviewSubmitting || !selectedDoctorId || reviewReason.trim().length < 10}
              className="btn-primary min-h-[44px] w-full justify-center text-sm disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{reviewSubmitting ? 'Submitting...' : 'Submit Review Request'}</span>
            </button>
          </form>
        </div>
      </AccessibleModal>

      {/* Released Report Full View Modal */}
      <AccessibleModal
        isOpen={Boolean(expandedReport)}
        onClose={closeReportModal}
        title="Signed Physician Diagnostic Report"
        subtitle={
          expandedReport
            ? `${expandedReport.doctor?.name || 'Attending Physician'} · ${new Date(
                expandedReport.finalizedAt || expandedReport.createdAt
              ).toLocaleString()}`
            : ''
        }
        maxWidth="max-w-xl"
        footer={
          <button type="button" onClick={closeReportModal} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {expandedReport && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Clinical Findings</h4>
              <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                {expandedReport.clinicalFindings || 'No findings reported.'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Diagnostic Impression</h4>
              <p className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-forest font-medium whitespace-pre-line">
                {expandedReport.impression || '—'}
              </p>
            </div>
            {expandedReport.recommendations && (
              <div>
                <h4 className="text-xs font-bold text-forest mb-1">Recommendations</h4>
                <p className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-text-secondary whitespace-pre-line">
                  {expandedReport.recommendations}
                </p>
              </div>
            )}
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
