import { useState, useEffect, useCallback } from 'react'
import {
  Loader2, AlertCircle, ScanLine, ZoomIn, ZoomOut, RotateCw,
  Layers, Sliders, RefreshCw, Lock, Info, Sparkles,
} from 'lucide-react'
import { scansApi } from '../../services/api'
import { useAuthenticatedMedia } from '../../hooks/useAuthenticatedMedia'
import { SUPPORTED_DISEASES } from './scanConstants'

function fmtBytes(b) {
  if (!b) return '—'
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Reusable authenticated radiograph viewport with zoom, pan, rotation, invert,
 * disease-specific Grad-CAM selection/generation, and opacity slider.
 */
export default function RadiographViewport({
  scan,
  scanId,
  heatmaps = [],
  gradcamConfigured = false,
  selectedDisease,
  onSelectDisease,
  onGenerateGradcam,
  generatingGradcam = false,
  gradcamError = '',
  canGenerateGradcam = true,
}) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 })
  const [invertColors, setInvertColors] = useState(false)
  const [showHeatmap, setShowHeatmap] = useState(false)
  const [heatmapOpacity, setHeatmapOpacity] = useState(65)
  const [mediaRetry, setMediaRetry] = useState(0)

  const currentPredModel = scan?.prediction?.modelVersion || null

  const activeHeatmap =
    heatmaps.find(
      (h) =>
        h.targetClass === selectedDisease &&
        (!currentPredModel || h.modelVersion === currentPredModel)
    ) || null

  const staleHeatmap =
    !activeHeatmap && currentPredModel
      ? heatmaps.find((h) => h.targetClass === selectedDisease && h.modelVersion !== currentPredModel)
      : null

  const hasMatchingHeatmap = Boolean(activeHeatmap)

  useEffect(() => {
    if (!hasMatchingHeatmap && showHeatmap) {
      setShowHeatmap(false)
    }
  }, [hasMatchingHeatmap, showHeatmap])

  const isDicom = scan?.mimeType === 'application/dicom'
  const baseMedia = useAuthenticatedMedia(
    scansApi.getImagePath(scanId),
    Boolean(scan && !isDicom),
    mediaRetry
  )

  const heatmapPath = activeHeatmap
    ? scansApi.getHeatmapPath(scanId, {
        targetClass: activeHeatmap.targetClass,
        modelVersion: activeHeatmap.modelVersion,
      })
    : null

  const heatmapMedia = useAuthenticatedMedia(
    heatmapPath,
    Boolean(heatmapPath && showHeatmap),
    mediaRetry
  )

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
            disabled={!hasMatchingHeatmap}
            onClick={() => setShowHeatmap((v) => !v)}
            title={
              hasMatchingHeatmap
                ? `Toggle ${selectedDisease} Grad-CAM overlay`
                : `No ${selectedDisease} Grad-CAM generated for the active model yet`
            }
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              !hasMatchingHeatmap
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

      {/* Disease-Specific Grad-CAM Selection & Generation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs bg-warm-50 border-b border-warm-200">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`gradcam-class-${scanId}`} className="font-semibold text-forest">
            Target Disease:
          </label>
          <select
            id={`gradcam-class-${scanId}`}
            value={selectedDisease}
            onChange={(e) => onSelectDisease?.(e.target.value)}
            className="input py-1 px-2.5 text-xs w-auto min-h-[34px]"
          >
            {SUPPORTED_DISEASES.map((disease) => {
              const stored = heatmaps.some(
                (h) =>
                  h.targetClass === disease &&
                  (!currentPredModel || h.modelVersion === currentPredModel)
              )
              return (
                <option key={disease} value={disease}>
                  {disease} {stored ? '(Ready)' : ''}
                </option>
              )
            })}
          </select>
        </div>

        {canGenerateGradcam && onGenerateGradcam && (
          <button
            type="button"
            disabled={!gradcamConfigured || generatingGradcam}
            onClick={() => onGenerateGradcam(selectedDisease, Boolean(hasMatchingHeatmap))}
            title={
              !gradcamConfigured
                ? 'Grad-CAM service is not configured yet'
                : hasMatchingHeatmap
                  ? `Re-generate ${selectedDisease} Grad-CAM heatmap`
                  : `Generate ${selectedDisease} Grad-CAM heatmap`
            }
            className="btn-secondary min-h-[34px] py-1 px-3 text-xs disabled:opacity-50"
          >
            {generatingGradcam ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-sage-600" />
            )}
            <span>
              {generatingGradcam
                ? 'Generating Heatmap...'
                : !gradcamConfigured
                  ? 'Grad-CAM Not Configured'
                  : hasMatchingHeatmap
                    ? `Refresh ${selectedDisease} Heatmap`
                    : `Generate ${selectedDisease} Heatmap`}
            </span>
          </button>
        )}
      </div>

      {gradcamError && (
        <div className="px-4 py-2 text-xs bg-rose-50 border-b border-rose-200 text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{gradcamError}</span>
        </div>
      )}

      {staleHeatmap && !activeHeatmap && (
        <div className="px-4 py-2 text-xs bg-amber-50 border-b border-amber-200 text-amber-900">
          Stored <span className="font-semibold">{selectedDisease}</span> overlay belongs to model{' '}
          <span className="font-mono">{staleHeatmap.modelVersion}</span>, which differs from the active prediction model{' '}
          <span className="font-mono">{currentPredModel}</span>. Generate a refreshed heatmap to view an aligned overlay.
        </div>
      )}

      {/* Overlay opacity bar (only when real heatmap is enabled and loaded) */}
      {showHeatmap && hasMatchingHeatmap && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2 text-xs bg-sage-50 border-b border-sage-200">
          <label htmlFor={`gradcam-opacity-${scanId}`} className="text-forest font-semibold">
            Grad-CAM Opacity ({selectedDisease}):
          </label>
          <input
            id={`gradcam-opacity-${scanId}`}
            type="range"
            min="10"
            max="100"
            value={heatmapOpacity}
            onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
            className="w-36 accent-sage-600 cursor-pointer"
          />
          <span className="font-mono font-bold text-forest">{heatmapOpacity}%</span>
          <span className="text-text-secondary">
            Model: <span className="font-mono">{activeHeatmap.modelVersion}</span>
            {activeHeatmap.layer ? ` · Layer: ${activeHeatmap.layer}` : ''}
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
                alt={`${selectedDisease} Grad-CAM attention overlay`}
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
          {hasMatchingHeatmap
            ? showHeatmap
              ? `${selectedDisease} Grad-CAM active (drag to pan)`
              : `${selectedDisease} Grad-CAM ready (click Overlay to view)`
            : `Original image (${selectedDisease} Grad-CAM not generated)`}
        </span>
      </div>
    </div>
  )
}
