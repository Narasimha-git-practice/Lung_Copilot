/**
 * ScanAnalysis — Honest, authenticated medical radiograph study viewer.
 * - Fetches original image and optional Grad-CAM heatmap via Axios blob with AbortController
 * - Displays separate Upload, AI Analysis, and Doctor Review statuses
 * - Never renders fake fixtures, fake percentages, fake heatmaps, or hardcoded anatomy metadata
 */

import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Loader2, AlertCircle, ScanLine, FileText, Activity,
  ZoomIn, ZoomOut, RotateCw, Brain, MessageSquare,
  Layers, Sliders, RefreshCw, ShieldAlert, Lock, ArrowLeft, Info,
} from 'lucide-react'
import { scansApi, predictionsApi } from '../../services/api'
import { useAuthenticatedMedia } from '../../hooks/useAuthenticatedMedia'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'

const TARGET_CONDITIONS = ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule']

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

function ImageViewer({ scan, scanId }) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 })
  const [invertColors, setInvertColors] = useState(false)
  // Default strictly to original image (heatmap off unless user enables & real heatmap exists)
  const [showHeatmap, setShowHeatmap] = useState(false)
  const [heatmapOpacity, setHeatmapOpacity] = useState(65)
  const [mediaRetry, setMediaRetry] = useState(0)

  const isDicom = scan?.mimeType === 'application/dicom'
  const baseMedia = useAuthenticatedMedia(
    scansApi.getImagePath(scanId),
    Boolean(scan && !isDicom),
    mediaRetry
  )
  const heatmapMedia = useAuthenticatedMedia(
    scansApi.getHeatmapPath(scanId),
    Boolean(scan?.heatmapUrl && showHeatmap),
    mediaRetry
  )

  const hasHeatmap = Boolean(scan?.heatmapUrl)

  const handleReset = useCallback(() => {
    setZoom(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
    setInvertColors(false)
  }, [])

  const handleKeyDown = (e) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))))
    } else if (e.key === '-') {
      e.preventDefault()
      setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault()
      setRotation((r) => (r + 90) % 360)
    } else if (e.key === '0') {
      e.preventDefault()
      handleReset()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setPan((p) => ({ ...p, x: p.x - 20 }))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      setPan((p) => ({ ...p, x: p.x + 20 }))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setPan((p) => ({ ...p, y: p.y - 20 }))
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setPan((p) => ({ ...p, y: p.y + 20 }))
    }
  }

  return (
    <div
      className="card overflow-hidden flex flex-col bg-white border border-warm-300 shadow-card outline-none focus:ring-2 focus:ring-sage-600"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Radiograph image viewer. Use plus and minus keys to zoom, arrow keys to pan, R to rotate, and 0 to reset."
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-warm-200 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <ScanLine className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span className="text-sm font-bold text-forest truncate">Radiograph Viewer</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!hasHeatmap}
            onClick={() => setShowHeatmap((v) => !v)}
            title={
              hasHeatmap
                ? 'Toggle Grad-CAM attention overlay'
                : 'Grad-CAM overlay unavailable until the AI heatmap service processes this study'
            }
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              !hasHeatmap
                ? 'bg-warm-100 text-text-muted cursor-not-allowed'
                : showHeatmap
                  ? 'btn-primary'
                  : 'btn-secondary'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Overlay</span>
          </button>

          <button
            type="button"
            onClick={() => setInvertColors((v) => !v)}
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              invertColors ? 'btn-primary' : 'btn-secondary'
            }`}
            title="Invert grayscale contrast (shortcut: none)"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Invert</span>
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
            className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs w-11 text-center font-mono font-medium text-forest">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))))}
            className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest"
            aria-label="Rotate 90 degrees"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-2.5 rounded-lg flex items-center gap-1 bg-warm-100 hover:bg-sage-100 text-forest text-xs font-medium"
            title="Reset zoom, pan, and rotation (0)"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Overlay opacity bar (only when real heatmap is enabled and loaded) */}
      {showHeatmap && hasHeatmap && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2 text-xs bg-sage-50 border-b border-sage-200">
          <label htmlFor="gradcam-opacity" className="text-forest font-semibold">
            Grad-CAM Opacity:
          </label>
          <input
            id="gradcam-opacity"
            type="range"
            min="10"
            max="100"
            value={heatmapOpacity}
            onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
            className="w-36 accent-sage-600 cursor-pointer"
          />
          <span className="font-mono font-bold text-forest">{heatmapOpacity}%</span>
          <span className="text-text-secondary">
            Attention maps highlight model focus areas and are not confirmed lesions.
          </span>
        </div>
      )}

      {/* Main Viewport */}
      <div
        className="relative flex items-center justify-center overflow-hidden select-none bg-[#0b1218] min-h-[340px] sm:min-h-[460px]"
        onMouseDown={(e) => {
          if (baseMedia.status !== 'ready') return
          setDragging(true)
          setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y })
        }}
        onMouseMove={(e) => {
          if (!dragging) return
          setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y })
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
      >
        {isDicom ? (
          <div className="p-8 text-center max-w-md space-y-2 text-warm-100">
            <Info className="w-8 h-8 mx-auto text-sage-300" />
            <p className="text-sm font-semibold">DICOM Preview Unavailable</p>
            <p className="text-xs text-warm-200 leading-relaxed">
              This study was stored as <span className="font-mono">application/dicom</span>. Browser pixel preview requires a dedicated DICOM renderer.
            </p>
          </div>
        ) : baseMedia.status === 'loading' ? (
          <div className="flex flex-col items-center gap-3 text-warm-100 p-8">
            <Loader2 className="w-7 h-7 animate-spin text-sage-300" />
            <p className="text-xs">Loading authenticated radiograph from GridFS...</p>
          </div>
        ) : baseMedia.status !== 'ready' ? (
          <div className="p-8 text-center max-w-md space-y-3 text-warm-100">
            {baseMedia.status === 'unauthorized' || baseMedia.status === 'forbidden' ? (
              <Lock className="w-8 h-8 mx-auto text-rose-400" />
            ) : (
              <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
            )}
            <p className="text-sm font-semibold capitalize">
              {baseMedia.status === 'missing'
                ? 'Image Not Found'
                : baseMedia.status === 'corrupt'
                  ? 'Corrupt Image Data'
                  : baseMedia.status === 'unsupported'
                    ? 'Unsupported Format'
                    : baseMedia.status === 'forbidden'
                      ? 'Access Denied'
                      : baseMedia.status === 'unauthorized'
                        ? 'Authentication Required'
                        : 'Unable to Load Image'}
            </p>
            <p className="text-xs text-warm-200 leading-relaxed">{baseMedia.errorMessage}</p>
            {baseMedia.status !== 'forbidden' && (
              <button
                type="button"
                onClick={() => setMediaRetry((n) => n + 1)}
                className="btn-secondary text-xs min-h-[40px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Image</span>
              </button>
            )}
          </div>
        ) : (
          <div
            className={`relative ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              transition: dragging ? 'none' : 'transform 0.15s ease-out',
              filter: invertColors ? 'invert(1)' : 'none',
            }}
          >
            <img
              src={baseMedia.objectUrl}
              alt={scan?.originalFilename || 'Chest radiograph'}
              className="max-h-[460px] max-w-full object-contain pointer-events-none rounded"
              onError={baseMedia.markCorrupt}
            />
            {showHeatmap && heatmapMedia.status === 'ready' && (
              <img
                src={heatmapMedia.objectUrl}
                alt="Grad-CAM attention overlay"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                style={{ opacity: heatmapOpacity / 100, mixBlendMode: 'screen' }}
              />
            )}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs bg-warm-50 border-t border-warm-200">
        <span className="text-text-secondary font-mono truncate">
          {scan?.originalFilename} · {scan?.mimeType} · {fmtBytes(scan?.fileSize)}
        </span>
        <span className="text-text-muted">
          {hasHeatmap
            ? showHeatmap
              ? 'Overlay active (drag to pan)'
              : 'Original image (drag to pan, +/- zoom)'
            : 'Original image only (no Grad-CAM generated)'}
        </span>
      </div>
    </div>
  )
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
    status: 'not_checked',
    data: null,
    supportedLabels: TARGET_CONDITIONS,
    message: '',
    error: '',
  })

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
      const [scanRes, predRes] = await Promise.all([
        scansApi.get(scanId, { signal }),
        predictionsApi.get(scanId, { signal }).catch((err) => ({
          _isNetworkError: true,
          err,
        })),
      ])

      if (signal?.aborted) return
      setScan(scanRes.data.scan)

      if (predRes?._isNetworkError) {
        setPredictionState({
          loading: false,
          status: 'unavailable',
          data: null,
          supportedLabels: TARGET_CONDITIONS,
          message: '',
          error:
            predRes.err?.response?.data?.error?.message ||
            'Unable to reach prediction service.',
        })
      } else {
        setPredictionState({
          loading: false,
          status: predRes.data?.status || 'not_configured',
          data: predRes.data?.prediction || null,
          supportedLabels: predRes.data?.supportedLabels || TARGET_CONDITIONS,
          message: predRes.data?.message || '',
          error: '',
        })
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      const httpStatus = err.response?.status
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Unable to load radiograph study.'
      setLoadError({ status: httpStatus || 500, message: msg })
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
    setPredictionState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const res = await predictionsApi.run(scan._id)
      setPredictionState({
        loading: false,
        status: res.data?.status || 'not_configured',
        data: res.data?.prediction || null,
        supportedLabels: res.data?.supportedLabels || TARGET_CONDITIONS,
        message: res.data?.message || '',
        error: '',
      })
      if (res.data?.status === 'complete') {
        loadStudy()
      }
    } catch (err) {
      setPredictionState((prev) => ({
        ...prev,
        loading: false,
        status: 'unavailable',
        error:
          err.response?.data?.error?.message ||
          'Network or server error contacting AI prediction endpoint.',
      }))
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
  const conditions = predictionState.data?.conditions || []
  const hasRealPredictions = predictionState.status === 'complete' && conditions.length > 0

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 animate-fade-in">
      {/* Study Identity & 3 Separate Status Indicators */}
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
          <span
            className={`badge ${
              predictionState.status === 'complete'
                ? 'badge-green'
                : predictionState.status === 'unavailable'
                  ? 'badge-red'
                  : 'badge-amber'
            }`}
          >
            AI:{' '}
            {predictionState.status === 'complete'
              ? 'Complete'
              : predictionState.status === 'not_configured'
                ? 'Not Configured'
                : predictionState.status === 'not_run'
                  ? 'Not Run'
                  : 'Unavailable'}
          </span>
          <span className={`badge ${reviewBadge.cls}`}>Review: {reviewBadge.label}</span>
        </div>
      </div>

      {/* Main Split: Viewer + Analysis/Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <ImageViewer scan={scan} scanId={scan._id} />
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
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-sage-600" />
                  <span className="text-sm font-bold text-forest">Model Classification Status</span>
                </div>
                {(isDoctor || isAdmin) && (
                  <button
                    type="button"
                    disabled={predictionState.loading || predictionState.status === 'not_configured'}
                    onClick={handleRunAnalysis}
                    title={
                      predictionState.status === 'not_configured'
                        ? 'Disabled until a Python ML provider is configured by Admin/Server'
                        : 'Run model inference'
                    }
                    className="btn-primary min-h-[38px] text-xs px-3 disabled:opacity-50"
                  >
                    {predictionState.loading ? 'Running...' : 'Run Analysis'}
                  </button>
                )}
              </div>

              {predictionState.status === 'not_configured' && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs text-amber-900">
                  <p className="font-bold">AI Prediction Provider Not Configured</p>
                  <p className="leading-relaxed">
                    {predictionState.message ||
                      'No Python ML service URL is configured. Original radiographs remain safely stored and reviewable by your physician.'}
                  </p>
                  <p className="text-[11px] text-amber-800 pt-1">
                    Configured target labels when connected: {predictionState.supportedLabels.join(', ')}.
                  </p>
                </div>
              )}

              {predictionState.status === 'unavailable' && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-900">
                  <p className="font-bold">AI Service Request Failed</p>
                  <p>{predictionState.error}</p>
                </div>
              )}

              {predictionState.status === 'not_run' && (
                <div className="p-4 rounded-xl bg-warm-50 border border-warm-200 text-xs text-text-secondary">
                  Inference service is connected, but analysis has not been run for this study yet.
                </div>
              )}

              {hasRealPredictions ? (
                <div className="space-y-3">
                  <p className="text-xs text-text-secondary bg-warm-50 p-2.5 rounded-lg border border-warm-200">
                    Uncalibrated model scores for {scan.prediction?.modelVersion || 'DenseNet-121'}. Scores are not calibrated clinical probabilities or confirmed diagnoses.
                  </p>
                  {conditions.map((c) => {
                    const scoreNum = typeof c.confidence === 'number' ? c.confidence : null
                    return (
                      <div key={c.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-forest">{c.name}</span>
                          <span className="font-mono font-bold text-forest">
                            {scoreNum !== null ? scoreNum.toFixed(3) : '—'}
                          </span>
                        </div>
                        {scoreNum !== null && (
                          <div className="w-full h-2 bg-warm-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-sage-600 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, scoreNum <= 1 ? scoreNum * 100 : scoreNum))}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-forest">Prepared Label Slots</p>
                  <div className="grid grid-cols-2 gap-2">
                    {predictionState.supportedLabels.map((lbl) => (
                      <div key={lbl} className="p-2.5 rounded-lg bg-warm-50 border border-warm-200 text-xs flex justify-between">
                        <span className="text-forest font-medium">{lbl}</span>
                        <span className="font-mono text-text-muted">—</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {user?.role === 'patient' && (
                <div className="p-3 rounded-xl bg-sage-50 border border-sage-200 text-xs text-forest leading-relaxed">
                  {scan.reviewStatus === 'reviewed'
                    ? 'Your physician has finalized and shared a diagnostic report for this study. View it in My X-rays & Reports.'
                    : scan.visibility === 'shared_with_doctor'
                      ? 'This radiograph is shared with your consulting physician for review.'
                      : 'This radiograph is stored privately in your account and has not been shared with a doctor yet.'}
                </div>
              )}
            </div>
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
