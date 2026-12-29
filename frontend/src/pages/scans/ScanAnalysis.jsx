/**
 * ScanAnalysis — Honest, authenticated medical radiograph study viewer for Doctors & Admins.
 * - Uses shared RadiographViewport & PredictionScoresCard
 * - Supports disease-specific Grad-CAM generation & independent DenseNet / Grad-CAM statuses
 * - Preserves separate Upload, AI Inference, and Doctor Review statuses
 */

import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Loader2, FileText, Activity, MessageSquare, RefreshCw, ShieldAlert, ArrowLeft,
} from 'lucide-react'
import {
  scansApi,
  predictionsApi,
  classifyClinicalAiError,
  getApiErrorMessage,
} from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'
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

const REVIEW_LABELS = {
  unreviewed: { label: 'Awaiting Doctor Review', cls: 'badge-amber' },
  draft: { label: 'Draft Report Saved', cls: 'badge-amber' },
  finalized_hidden: { label: 'Finalized (Private to Chart)', cls: 'badge-sage' },
  finalized_shared: { label: 'Finalized & Released', cls: 'badge-green' },
  reviewed: { label: 'Doctor Report Available', cls: 'badge-green' },
  pending_review: { label: 'Shared for Doctor Review', cls: 'badge-amber' },
  private: { label: 'Private Study (Not Shared)', cls: 'badge-gray' },
}

export default function ScanAnalysis({ scanIdOverride, patientIdContext }) {
  const params = useParams()
  const scanId = scanIdOverride || params.scanId || params.id
  const navigate = useNavigate()
  const { user, isDoctor, isAdmin } = useAuth()

  const [scan, setScan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [activeTab, setActiveTab] = useState('analysis')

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

  const backDestination =
    isDoctor && (patientIdContext || scan?.patientId?._id)
      ? `/doctor/patients/${patientIdContext || scan.patientId._id}/scans`
      : isDoctor
        ? '/doctor/scan-history'
        : user?.role === 'patient'
          ? '/patient/my-results'
          : '/admin/scans'

  usePageHeader(
    'Radiograph Study Inspection',
    backDestination,
    isDoctor && scan ? (
      <div className="flex items-center gap-2">
        <Link
          to={`/doctor/patients/${scan.patientId?._id || scan.patientId}/reports/new?scanId=${scan._id}`}
          className="btn-secondary min-h-[40px] text-xs px-3"
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Draft Report</span>
        </Link>
        <Link
          to={`/doctor/patients/${scan.patientId?._id || scan.patientId}/scans/${scan._id}/chat`}
          className="btn-primary min-h-[40px] text-xs px-3"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ask AI</span>
        </Link>
      </div>
    ) : null
  )

  const loadStudy = useCallback(async (signal) => {
    setLoading(true)
    setLoadError(null)
    setScan(null)
    try {
      const [scanRes, statusRes, predRes, gradcamRes] = await Promise.all([
        scansApi.get(scanId, { signal }),
        predictionsApi.status({ signal }).catch(() => null),
        predictionsApi.get(scanId, { signal }).catch((err) => ({ _isNetworkError: true, err })),
        predictionsApi.getGradcamStatus(scanId, {}, { signal }).catch(() => null),
      ])

      if (signal?.aborted) return
      const scanDoc = scanRes.data.scan
      setScan(scanDoc)

      if (statusRes?.data) {
        setGradcamConfigured(Boolean(statusRes.data.gradcamConfigured))
      }

      if (predRes?._isNetworkError) {
        const classified = classifyClinicalAiError(
          predRes.err,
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
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      const httpStatus = err.response?.status
      setLoadError({
        status: httpStatus || 500,
        message: getApiErrorMessage(err, 'Unable to load radiograph study.'),
      })
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [scanId])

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
        'Unable to run AI analysis for this radiograph.'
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
        setGradcamError(res.data.message || 'Grad-CAM provider not configured.')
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

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
        <p className="text-sm text-text-secondary font-medium">Loading study metadata...</p>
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
          {loadError?.status === 403
            ? 'Access Denied'
            : loadError?.status === 400
              ? 'Invalid Study Identifier'
              : 'Radiograph Study Not Found'}
        </h2>
        <p className="text-sm text-text-secondary">
          {loadError?.message || 'The requested study could not be loaded.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate(backDestination)}
            className="btn-secondary min-h-[44px] text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={() => loadStudy()}
            className="btn-primary min-h-[44px] text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    )
  }

  const reviewBadge = REVIEW_LABELS[scan.reviewStatus] || REVIEW_LABELS.unreviewed
  const aiBadge = getInferenceBadge(predictionState.status)
  const canRun = isDoctor || isAdmin || user?.role === 'patient'

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 animate-fade-in">
      {/* Study Identity & Separate Status Indicators */}
      <div className="card p-4 sm:p-5 bg-white border border-warm-300 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Activity className="w-5 h-5 text-sage-600 mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-forest truncate">
              {scan.patientId?.name || 'Patient Chart'}{' '}
              <span className="font-mono text-sage-700">({scan.patientId?.patientId || '—'})</span>
            </p>
            <p className="text-xs text-text-secondary mt-0.5 break-all">
              Study: <span className="font-mono">{scan.originalFilename}</span> · Uploaded {fmtDate(scan.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="badge badge-sage">Upload: Stored in GridFS</span>
          <span className={`badge ${aiBadge.cls}`}>AI: {aiBadge.label}</span>
          <span className={`badge ${reviewBadge.cls}`}>Review: {reviewBadge.label}</span>
        </div>
      </div>

      {/* Main Split: Viewer + Analysis/Metadata */}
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
            canGenerateGradcam={canRun}
          />
        </div>

        <div className="lg:col-span-5 card p-5 bg-white border border-warm-300 shadow-card space-y-4">
          <div className="flex gap-1.5 p-1 rounded-xl bg-warm-100 border border-warm-200">
            <button
              type="button"
              className={`flex-1 min-h-[40px] py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'analysis' ? 'bg-sage-600 text-white shadow-sm' : 'text-text-secondary hover:text-forest'
              }`}
              onClick={() => setActiveTab('analysis')}
            >
              AI Analysis
            </button>
            <button
              type="button"
              className={`flex-1 min-h-[40px] py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'metadata' ? 'bg-sage-600 text-white shadow-sm' : 'text-text-secondary hover:text-forest'
              }`}
              onClick={() => setActiveTab('metadata')}
            >
              Study Details
            </button>
          </div>

          {activeTab === 'analysis' ? (
            <PredictionScoresCard
              predictionState={predictionState}
              onRunAnalysis={handleRunAnalysis}
              canRunAnalysis={canRun}
              isPatientView={user?.role === 'patient'}
              selectedDisease={selectedDisease}
              onSelectDisease={setSelectedDisease}
            />
          ) : (
            <div className="space-y-3 text-xs">
              <div className="card divide-y divide-warm-200 rounded-xl overflow-hidden bg-white border border-warm-300">
                {[
                  { label: 'Patient Name', val: scan.patientId?.name || '—' },
                  { label: 'Patient ID', val: scan.patientId?.patientId || '—' },
                  { label: 'Original Filename', val: scan.originalFilename || '—' },
                  { label: 'MIME Type', val: scan.mimeType || '—' },
                  { label: 'File Size', val: fmtBytes(scan.fileSize) },
                  { label: 'Visibility', val: scan.visibility === 'private' ? 'Private' : 'Shared with Doctor' },
                  { label: 'Uploaded By', val: scan.uploadedBy?.name || '—' },
                  { label: 'Uploaded At', val: fmtDate(scan.createdAt) },
                ].map(({ label, val }) => (
                  <div key={label} className="flex justify-between items-center gap-3 px-3.5 py-2.5">
                    <span className="text-text-secondary">{label}</span>
                    <span className="font-semibold text-forest font-mono text-right break-all">{val}</span>
                  </div>
                ))}
              </div>
              {scan.clinicalNotes && (
                <div className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 space-y-1">
                  <p className="font-semibold text-forest">Upload Clinical Notes</p>
                  <p className="text-text-secondary leading-relaxed">{scan.clinicalNotes}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
