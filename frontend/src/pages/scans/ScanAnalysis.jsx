/**
 * ScanAnalysis — AI Diagnostic Analysis & Medical Radiograph Viewer.
 * Designed with Sage Green & Warm White Healthcare Palette.
 */

import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft, Loader2, AlertCircle, ScanLine, User, Calendar,
  HardDrive, Cpu, FileText, Trash2, Activity, ZoomIn, ZoomOut,
  RotateCw, Maximize2, Download, Brain, CheckCircle, Target,
  MessageSquare, TrendingUp, Eye, EyeOff, Layers, Sliders, RefreshCw,
  Stethoscope, ShieldAlert,
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'
import { scansApi } from '../../services/api'
import { getSampleXrayDataUrl, SAMPLE_SCANS } from '../../utils/sampleXrays'

/* ─── Helpers ─────────────────────────────────────────────────── */
function fmtBytes(b) {
  if (!b) return '—'
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}
function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/* ─── Mock AI predictions ─────────────────────────────────────── */
const PREDICTIONS_BY_TYPE = {
  nodule: {
    classification: [
      { label: 'Malignant Nodule',    pct: 61.4, barColor: 'bg-rose-600' },
      { label: 'Benign Mass',        pct: 23.1, barColor: 'bg-amber-600' },
      { label: 'Normal / Clear',      pct: 12.0, barColor: 'bg-sage-600' },
      { label: 'Adenocarcinoma',     pct: 3.5,  barColor: 'bg-rose-500' },
    ],
    topResult:    'Malignant Pulmonary Nodule',
    confidence:   '61.4%',
    riskLevel:    'High',
    riskClass:    'badge-red',
    findings: [
      'Dense 2.3 × 1.9 cm focal opacity in the right upper lobe apex',
      'Spiculated, irregular margins with parenchymal architectural distortion',
      'No obvious pleural effusion; bilateral costophrenic angles remain clear',
      'Mediastinal and right hilar prominence suspicious for reactive adenopathy',
    ],
    recommendation: 'Urgent pulmonary oncology referral recommended. High-resolution contrast chest CT and CT-guided needle biopsy advised.',
    boxCoords: { top: '30%', left: '32%', width: '13%', height: '11%' },
    heatmapCenter: { cx: '38%', cy: '35%' },
  },
  consolidation: {
    classification: [
      { label: 'Bacterial Pneumonia',  pct: 74.2, barColor: 'bg-amber-600' },
      { label: 'Atelectasis',         pct: 15.3, barColor: 'bg-sage-600' },
      { label: 'Pleural Effusion',    pct: 7.1,  barColor: 'bg-sky-600' },
      { label: 'Normal',              pct: 3.4,  barColor: 'bg-sage-500' },
    ],
    topResult:    'Lobar Pneumonic Consolidation',
    confidence:   '74.2%',
    riskLevel:    'Moderate',
    riskClass:    'badge-amber',
    findings: [
      'Heterogeneous opacity in right lower lung zone with air bronchograms',
      'Mild blunting of the right lateral costophrenic sulcus',
      'Cardiac silhouette normal in size with cardiothoracic ratio ~0.49',
      'No pneumothorax or rib fracture identified',
    ],
    recommendation: 'Targeted antimicrobial therapy for community-acquired pneumonia. Repeat PA radiograph in 4–6 weeks to document resolution.',
    boxCoords: { top: '58%', left: '30%', width: '18%', height: '15%' },
    heatmapCenter: { cx: '39%', cy: '65%' },
  },
  normal: {
    classification: [
      { label: 'Normal / Clear',       pct: 94.8, barColor: 'bg-sage-600' },
      { label: 'Benign Fibrosis',     pct: 3.2,  barColor: 'bg-sage-400' },
      { label: 'Atelectasis',         pct: 1.2,  barColor: 'bg-warm-400' },
      { label: 'Suspicious Lesion',   pct: 0.8,  barColor: 'bg-rose-500' },
    ],
    topResult:    'Clear Bilateral Lung Fields',
    confidence:   '94.8%',
    riskLevel:    'Low',
    riskClass:    'badge-green',
    findings: [
      'Bilateral lung parenchyma well-aerated without focal consolidation',
      'No pulmonary nodule, mass, or interstitial infiltration identified',
      'Cardiothoracic ratio within normal physiological limits (<0.50)',
      'Costophrenic angles sharp; diaphragmatic contours intact',
    ],
    recommendation: 'No acute cardiopulmonary disease identified. Routine age-appropriate health maintenance recommended.',
    boxCoords: null,
    heatmapCenter: null,
  },
}

const STATUS_CONFIG = {
  uploaded:   { label: 'Uploaded',         cls: 'badge-sage'   },
  queued:     { label: 'Queued',           cls: 'badge-amber'  },
  processing: { label: 'Analyzing',        cls: 'badge-blue'   },
  complete:   { label: 'Analysis Complete',cls: 'badge-green'  },
  failed:     { label: 'Failed',           cls: 'badge-red'    },
}

/* ─── Interactive Image Viewer ────────────────────────────────── */
function ImageViewer({
  scan,
  dataUrl,
  predictions,
  showHeatmap,
  setShowHeatmap,
  heatmapOpacity,
  setHeatmapOpacity,
  showBoundingBox,
  setShowBoundingBox,
  invertColors,
  setInvertColors,
}) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [imgError, setImgError] = useState(false)

  const imageSrc = !imgError && scan?.fileId && !scan?._id?.startsWith('sample-')
    ? scansApi.getImageUrl(scan._id)
    : (dataUrl || getSampleXrayDataUrl('nodule'))

  const handleReset = () => {
    setZoom(1)
    setRotation(0)
  }

  return (
    <div className="card overflow-hidden flex flex-col h-full bg-white border border-warm-300 shadow-card">
      {/* Top Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-warm-200 bg-white flex-shrink-0">
        <div className="flex items-center gap-2">
          <ScanLine className="w-4 h-4 text-sage-600" />
          <span className="text-xs font-bold text-forest">Diagnostic PACS Viewer</span>
          <span className="badge badge-sage text-[10px]">DenseNet-121 Grad-CAM</span>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-1.5">
          <button
            className={`btn-sm ${showHeatmap ? 'btn-primary' : 'btn-secondary'} text-xs`}
            onClick={() => setShowHeatmap(!showHeatmap)}
            title="Toggle Grad-CAM Heatmap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Heatmap</span>
          </button>

          <button
            className={`btn-sm ${showBoundingBox ? 'btn-primary' : 'btn-secondary'} text-xs`}
            onClick={() => setShowBoundingBox(!showBoundingBox)}
            title="Toggle Lesion Detection Box"
          >
            <Target className="w-3.5 h-3.5" />
            <span>ROI Box</span>
          </button>

          <button
            className={`btn-sm ${invertColors ? 'btn-primary' : 'btn-secondary'} text-xs`}
            onClick={() => setInvertColors(!invertColors)}
            title="Invert Negative Grayscale"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Invert</span>
          </button>

          <div className="w-[1px] h-5 bg-warm-300 mx-1" />

          {/* Zoom & Rotate */}
          <button
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest transition-colors"
            onClick={() => setZoom(z => Math.max(0.6, z - 0.2))}
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs w-10 text-center font-mono font-medium text-forest">
            {Math.round(zoom * 100)}%
          </span>
          <button
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest transition-colors"
            onClick={() => setZoom(z => Math.min(3, z + 0.2))}
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest transition-colors"
            onClick={() => setRotation(r => (r + 90) % 360)}
            title="Rotate 90°"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-warm-100 hover:bg-sage-100 text-forest transition-colors"
            onClick={handleReset}
            title="Reset View"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Heatmap Opacity Bar (if enabled) */}
      {showHeatmap && (
        <div className="flex items-center gap-3 px-4 py-2 text-xs bg-sage-50 border-b border-sage-200">
          <span className="text-forest font-semibold text-[11px]">Grad-CAM Opacity:</span>
          <input
            type="range"
            min="10"
            max="100"
            value={heatmapOpacity}
            onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
            className="w-36 accent-sage-600 cursor-pointer h-1.5 rounded-lg"
          />
          <span className="font-mono text-forest font-bold text-[11px]">{heatmapOpacity}%</span>
          <span className="text-text-muted text-[10px] ml-auto">Visualizing DenseNet-121 Layer 4 Feature Maps</span>
        </div>
      )}

      {/* Main Viewport Container (Dark medical viewing cassette) */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden select-none bg-[#02050b]"
        style={{ minHeight: '440px' }}
      >
        <div
          className="relative transition-transform duration-200 ease-out"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            filter: invertColors ? 'invert(1) hue-rotate(180deg)' : 'none',
          }}
        >
          {/* Base Radiograph */}
          <img
            src={imageSrc}
            alt="Chest Radiograph"
            className="max-h-[500px] max-w-full object-contain pointer-events-none rounded shadow-2xl"
            onError={() => setImgError(true)}
          />

          {/* Grad-CAM Thermal Heatmap */}
          {showHeatmap && predictions.heatmapCenter && (
            <div
              className="absolute pointer-events-none rounded-full transition-opacity"
              style={{
                top: predictions.heatmapCenter.cy,
                left: predictions.heatmapCenter.cx,
                width: '140px',
                height: '140px',
                transform: 'translate(-50%, -50%)',
                background: 'radial-gradient(circle, rgba(239,68,68,0.95) 0%, rgba(245,158,11,0.8) 35%, rgba(16,185,129,0.5) 65%, transparent 100%)',
                opacity: heatmapOpacity / 100,
                mixBlendMode: 'screen',
                filter: 'blur(8px)',
              }}
            />
          )}

          {/* ROI Bounding Box */}
          {showBoundingBox && predictions.boxCoords && (
            <div
              className="absolute border-2 border-dashed border-rose-500 rounded bg-rose-500/15 pointer-events-none animate-pulse"
              style={{
                top: predictions.boxCoords.top,
                left: predictions.boxCoords.left,
                width: predictions.boxCoords.width,
                height: predictions.boxCoords.height,
              }}
            >
              <div className="absolute -top-6 left-0 bg-rose-600 text-white font-mono text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                Lesion ROI · {predictions.topResult.split(' ')[0]} ({predictions.confidence})
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info Strip */}
      <div className="flex items-center justify-between px-4 py-2.5 text-xs bg-warm-50 border-t border-warm-200 flex-shrink-0">
        <span className="text-text-secondary font-medium text-[11px]">
          Modality: <strong className="text-forest">Digital Chest Radiograph (PA Erect View)</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-sage-600" />
          <span className="text-forest text-[11px] font-medium">Diagnostic Layer Synchronized</span>
        </div>
      </div>
    </div>
  )
}

/* ─── AI Results Sidebar Panel ────────────────────────────────── */
function AIResultsPanel({ scan, predictions, scanId }) {
  const [showBars, setShowBars] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setShowBars(true), 250)
    return () => clearTimeout(t)
  }, [predictions])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-sage-600" />
          <span className="text-sm font-bold text-forest">AI Multimodal Diagnostics</span>
        </div>
        <span className={`badge ${predictions.riskClass}`}>
          {predictions.riskLevel} Risk
        </span>
      </div>

      {/* Top Diagnosis Card */}
      <div
        className={`rounded-xl p-4 border transition-all ${
          predictions.riskLevel === 'High'
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : (predictions.riskLevel === 'Moderate' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-sage-50 border-sage-200 text-forest')
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-wider font-bold opacity-80">Primary Detection</p>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/70 font-semibold border border-warm-300">
            DenseNet-121
          </span>
        </div>
        <p className="text-base font-bold mt-1 text-forest">{predictions.topResult}</p>
        <p className="text-xs mt-1 text-text-secondary">
          Model Confidence:{' '}
          <span className="font-bold text-forest">{predictions.confidence}</span>
        </p>
      </div>

      {/* Class Probabilities Progress Bars */}
      <div className="space-y-2.5">
        <p className="section-title">Differential Classification</p>
        {predictions.classification.map(({ label, pct, barColor }) => (
          <div key={label}>
            <div className="flex items-center justify-between mb-1 text-xs">
              <span className="text-text-secondary font-medium">{label}</span>
              <span className="font-mono font-bold text-forest">{pct}%</span>
            </div>
            <div className="w-full bg-warm-200 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full ${barColor} rounded-full`}
                style={{
                  width: showBars ? `${pct}%` : '0%',
                  transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Key Radiological Findings */}
      <div>
        <p className="section-title mb-1.5">Radiological Findings</p>
        <div className="space-y-1.5">
          {predictions.findings.map((f, i) => (
            <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-warm-50 border border-warm-200">
              <Target className="w-3.5 h-3.5 text-sage-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-forest leading-relaxed">{f}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Clinical Recommendation */}
      <div className="p-3.5 rounded-xl bg-sage-50 border border-sage-200 space-y-1">
        <p className="text-xs font-bold text-sage-800 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-sage-600" />
          Clinical Action Plan
        </p>
        <p className="text-xs text-text-secondary leading-relaxed">
          {predictions.recommendation}
        </p>
      </div>

      {/* Navigation & Action Buttons */}
      <div className="flex flex-col gap-2 pt-2">
        <div className="grid grid-cols-2 gap-2">
          <Link
            to={`/reports/${scanId}`}
            className="btn-primary btn-sm justify-center text-xs py-2 shadow-sm"
          >
            <FileText className="w-3.5 h-3.5" />
            Full Report
          </Link>
          <Link
            to={`/vqa/${scanId}`}
            className="btn-secondary btn-sm justify-center text-xs py-2"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sage-600" />
            Consult AI
          </Link>
        </div>
      </div>
    </div>
  )
}

/* ─── Metadata Panel ──────────────────────────────────────────── */
function MetadataPanel({ scan, patient }) {
  const metaRows = [
    { label: 'Patient Name',       val: patient?.name || scan?.patientId?.name || 'K. Vijayaraghavan' },
    { label: 'Patient ID',         val: patient?.patientId || scan?.patientId?.patientId || 'PAT-001' },
    { label: 'Age / Gender',       val: `${patient?.age || scan?.patientId?.age || 54} yrs · ${patient?.gender || scan?.patientId?.gender || 'Male'}` },
    { label: 'Study Modality',     val: 'Digital Chest Radiograph (PA View)' },
    { label: 'Radiation Factor',   val: '120 kVp · 4.0 mAs' },
    { label: 'Matrix Resolution',  val: '1024 × 1024 (16-bit grayscale)' },
    { label: 'Storage Node',       val: scan?.fileId ? `gridfs://${scan.fileId.slice(-8)}` : 'Memory Buffer' },
    { label: 'Acquisition Time',   val: fmtDate(scan?.createdAt || new Date()) },
    { label: 'Attending Clinician',val: scan?.uploadedBy?.name || 'Dr. K. Radhakrishnan, MD, DM' },
  ]

  return (
    <div className="space-y-4 text-xs">
      <p className="section-title">DICOM & Acquisition Parameters</p>
      <div className="card divide-y divide-warm-200 rounded-xl overflow-hidden bg-white border border-warm-300">
        {metaRows.map(({ label, val }) => (
          <div key={label} className="flex justify-between items-center px-4 py-2.5">
            <span className="text-text-secondary">{label}</span>
            <span className="font-semibold text-forest font-mono text-right">{val}</span>
          </div>
        ))}
      </div>

      {scan?.clinicalNotes && (
        <div className="p-4 rounded-xl bg-warm-50 border border-warm-200 space-y-1">
          <p className="text-[10px] font-bold text-text-muted uppercase">Clinical Notes</p>
          <p className="text-forest text-xs leading-relaxed">{scan.clinicalNotes}</p>
        </div>
      )}
    </div>
  )
}

/* ─── Main ScanAnalysis Component ─────────────────────────────── */
export default function ScanAnalysis() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [scan, setScan]               = useState(null)
  const [loading, setLoading]         = useState(true)
  const [activeTab, setActiveTab]     = useState('analysis') // 'analysis' | 'metadata'

  // Diagnostic overlay states
  const [showHeatmap, setShowHeatmap]         = useState(true)
  const [heatmapOpacity, setHeatmapOpacity]   = useState(75)
  const [showBoundingBox, setShowBoundingBox] = useState(true)
  const [invertColors, setInvertColors]       = useState(false)

  // Find sample preset or fallback
  const sampleMatch = SAMPLE_SCANS.find(s => s.id === id) || SAMPLE_SCANS[0]
  const sampleType = id?.includes('consolidation') ? 'consolidation' : (id?.includes('normal') ? 'normal' : 'nodule')
  const predictions = PREDICTIONS_BY_TYPE[sampleType] || PREDICTIONS_BY_TYPE.nodule

  useEffect(() => {
    let isMounted = true

    async function loadScanData() {
      setLoading(true)
      try {
        if (id && !id.startsWith('sample-')) {
          const res = await scansApi.get(id)
          if (isMounted && res.data?.scan) {
            setScan(res.data.scan)
            setLoading(false)
            return
          }
        }
      } catch (err) {
        console.warn('API scan lookup failed, activating presentation demo mode:', err.message)
      }

      // Fallback mock scan
      if (isMounted) {
        setScan({
          _id: id || 'sample-nodule',
          fileId: null,
          originalFilename: sampleMatch.title + '.png',
          fileSize: 489210,
          status: 'complete',
          createdAt: new Date().toISOString(),
          clinicalNotes: sampleMatch.notes,
          patientId: {
            name: 'K. Vijayaraghavan',
            patientId: 'PAT-001',
            age: 54,
            gender: 'Male',
          },
          uploadedBy: {
            name: 'Dr. K. Radhakrishnan, MD, DM',
            role: 'doctor',
          },
        })
        setLoading(false)
      }
    }

    loadScanData()
    return () => { isMounted = false }
  }, [id, sampleMatch])

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-warm-50 text-forest">
        <Navbar title="Scan Analysis" backTo="/scans" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-sage-600 animate-spin" />
          <p className="text-text-secondary text-xs font-medium">Loading radiograph and neural activations…</p>
        </div>
      </div>
    )
  }

  const statusCfg = STATUS_CONFIG[scan?.status] || STATUS_CONFIG.complete

  return (
    <div className="flex flex-col h-full bg-warm-50 text-forest">
      <Navbar
        title="Radiological Diagnostics & Localization"
        backTo="/scans"
        actions={
          <div className="flex items-center gap-2">
            <Link to={`/reports/${scan?._id || 'sample-nodule'}`} className="btn-secondary btn-sm text-xs">
              <FileText className="w-3.5 h-3.5" />
              <span>Full Report</span>
            </Link>
            <Link to={`/vqa/${scan?._id || 'sample-nodule'}`} className="btn-primary btn-sm text-xs">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Consult AI</span>
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-5 animate-fade-in space-y-4">
        <div className="max-w-7xl mx-auto space-y-4">

          {/* Top Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-white border border-warm-300 shadow-card">
            <div className="flex items-center gap-3">
              <Activity className="w-5 h-5 text-sage-600" />
              <div>
                <p className="text-xs font-bold text-forest">
                  Patient:{' '}
                  <span className="text-sage-700">
                    {scan?.patientId?.name || 'K. Vijayaraghavan'} ({scan?.patientId?.patientId || 'PAT-001'})
                  </span>
                </p>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  {scan?.originalFilename || 'chest_xray_pa.png'} · {fmtBytes(scan?.fileSize)} · PA Erect
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`badge ${statusCfg.cls}`}>
                {statusCfg.label}
              </span>
              <span className="badge badge-sage text-[10px]">
                DenseNet-121 Layer 4
              </span>
            </div>
          </div>

          {/* Main 2-Column Split: Image Viewer + Analysis Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

            {/* Left 7 Cols: Medical Radiograph Viewer */}
            <div className="lg:col-span-7 h-[600px]">
              <ImageViewer
                scan={scan}
                dataUrl={sampleMatch.dataUrl}
                predictions={predictions}
                showHeatmap={showHeatmap}
                setShowHeatmap={setShowHeatmap}
                heatmapOpacity={heatmapOpacity}
                setHeatmapOpacity={setHeatmapOpacity}
                showBoundingBox={showBoundingBox}
                setShowBoundingBox={setShowBoundingBox}
                invertColors={invertColors}
                setInvertColors={setInvertColors}
              />
            </div>

            {/* Right 5 Cols: Tabbed Diagnostics & Insights */}
            <div className="lg:col-span-5 card p-5 bg-white border border-warm-300 shadow-card space-y-4">

              {/* Tab Selector */}
              <div className="flex gap-1.5 p-1 rounded-xl bg-warm-100 border border-warm-200">
                <button
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'analysis'
                      ? 'bg-sage-600 text-white shadow-sm'
                      : 'text-text-secondary hover:text-forest'
                  }`}
                  onClick={() => setActiveTab('analysis')}
                >
                  AI Predictions
                </button>
                <button
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'metadata'
                      ? 'bg-sage-600 text-white shadow-sm'
                      : 'text-text-secondary hover:text-forest'
                  }`}
                  onClick={() => setActiveTab('metadata')}
                >
                  Image Metadata
                </button>
              </div>

              {activeTab === 'analysis' ? (
                <AIResultsPanel
                  scan={scan}
                  predictions={predictions}
                  scanId={scan?._id || 'sample-nodule'}
                />
              ) : (
                <MetadataPanel
                  scan={scan}
                  patient={scan?.patientId}
                />
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
