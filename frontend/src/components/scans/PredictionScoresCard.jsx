import { Brain, AlertCircle, CheckCircle2 } from 'lucide-react'
import { SUPPORTED_DISEASES } from './scanConstants'

/**
 * Shared AI Prediction Results panel supporting all 6 statuses,
 * per-disease threshold/predictedPositive metadata, and patient preliminary guidance.
 */
export default function PredictionScoresCard({
  predictionState,
  onRunAnalysis,
  canRunAnalysis = true,
  isPatientView = false,
  selectedDisease,
  onSelectDisease,
}) {
  const conditions = predictionState.data?.conditions || []
  const hasRealPredictions = predictionState.status === 'complete' && conditions.length > 0
  const labels = predictionState.supportedLabels || SUPPORTED_DISEASES

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-sage-600" />
          <span className="text-sm font-bold text-forest">
            {isPatientView ? 'Preliminary AI Screening' : 'Model Classification Status'}
          </span>
        </div>

        {canRunAnalysis && onRunAnalysis && (
          <button
            type="button"
            disabled={
              predictionState.loading ||
              predictionState.status === 'processing' ||
              predictionState.status === 'not_configured'
            }
            onClick={onRunAnalysis}
            title={
              predictionState.status === 'not_configured'
                ? 'Disabled until a Python ML inference provider is configured'
                : 'Run AI analysis'
            }
            className="btn-primary min-h-[38px] text-xs px-3 disabled:opacity-50"
          >
            {predictionState.loading || predictionState.status === 'processing'
              ? 'Running...'
              : hasRealPredictions
                ? 'Re-run AI Analysis'
                : 'Run AI Analysis'}
          </button>
        )}
      </div>

      {isPatientView && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
          <span>
            <strong className="font-semibold">Preliminary AI Guidance:</strong> Automated chest X-ray screening outputs are informational only and must be interpreted by a licensed physician before making medical decisions.
          </span>
        </div>
      )}

      {predictionState.status === 'not_configured' && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs text-amber-900">
          <p className="font-bold">AI Prediction Provider Not Configured</p>
          <p className="leading-relaxed">
            {predictionState.message ||
              'No Python ML service URL is configured. Original radiographs remain safely stored and reviewable by a physician.'}
          </p>
          <p className="text-[11px] text-amber-800 pt-1">
            Supported target classes once connected: {labels.join(', ')}.
          </p>
        </div>
      )}

      {predictionState.error && predictionState.errorCategory === 'request_validation' && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5 text-xs text-amber-950">
          <p className="font-bold">Analysis Request Needs Attention</p>
          <p>{predictionState.error}</p>
        </div>
      )}

      {(predictionState.status === 'failed' || predictionState.status === 'unavailable') &&
        predictionState.errorCategory !== 'request_validation' && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5 text-xs text-rose-900">
            <p className="font-bold">
              {predictionState.status === 'unavailable'
                ? 'AI Service Temporarily Unavailable'
                : 'AI Prediction Validation Failed'}
            </p>
            <p>{predictionState.error || predictionState.message || 'Unable to obtain valid predictions.'}</p>
          </div>
        )}

      {predictionState.error &&
        predictionState.status === 'complete' &&
        predictionState.errorCategory !== 'request_validation' && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Latest retry failed ({predictionState.error}). Preserving the previous validated prediction below.
          </div>
        )}

      {predictionState.error &&
        !['failed', 'unavailable', 'complete'].includes(predictionState.status) &&
        predictionState.errorCategory !== 'request_validation' && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5 text-xs text-rose-900">
            <p className="font-bold">Unable to Run AI Analysis</p>
            <p>{predictionState.error}</p>
          </div>
        )}

      {predictionState.status === 'not_run' && (
        <div className="p-4 rounded-xl bg-warm-50 border border-warm-200 text-xs text-text-secondary">
          Inference service is connected, but AI analysis has not been executed for this study yet.
        </div>
      )}

      {predictionState.status === 'processing' && (
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
          AI classification is currently processing this chest radiograph...
        </div>
      )}

      {hasRealPredictions ? (
        <div className="space-y-3">
          <div className="text-xs text-text-secondary bg-warm-50 p-2.5 rounded-lg border border-warm-200 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Model: <strong className="font-mono text-forest">{predictionState.data.modelVersion}</strong>
              </span>
              {predictionState.data.provider && (
                <span>
                  Provider: <strong className="font-mono text-forest">{predictionState.data.provider}</strong>
                </span>
              )}
            </div>
            {predictionState.data.processedAt && (
              <p className="text-[11px] text-text-muted">
                Processed {new Date(predictionState.data.processedAt).toLocaleString()}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {conditions.map((c) => {
              const scoreNum = typeof c.confidence === 'number' ? c.confidence : null
              const thresholdNum = typeof c.threshold === 'number' ? c.threshold : null
              const isSelected = selectedDisease === c.name

              return (
                <div
                  key={c.name}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    isSelected ? 'bg-sage-50/70 border-sage-400' : 'bg-white border-warm-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onSelectDisease?.(c.name)}
                      className="font-semibold text-forest hover:underline text-left"
                    >
                      {c.name}
                    </button>

                    <div className="flex items-center gap-2">
                      {typeof c.predictedPositive === 'boolean' && (
                        <span
                          className={`badge text-[10px] ${
                            c.predictedPositive ? 'badge-amber' : 'badge-gray'
                          }`}
                        >
                          {c.predictedPositive ? 'Above Threshold' : 'Below Threshold'}
                        </span>
                      )}
                      <span className="font-mono font-bold text-forest">
                        {scoreNum !== null ? scoreNum.toFixed(3) : '—'}
                      </span>
                    </div>
                  </div>

                  {scoreNum !== null && (
                    <div className="w-full h-2 bg-warm-200 rounded-full overflow-hidden mt-2 relative">
                      <div
                        className={`h-full rounded-full ${
                          c.predictedPositive ? 'bg-amber-600' : 'bg-sage-600'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(0, scoreNum <= 1 ? scoreNum * 100 : scoreNum))}%`,
                        }}
                      />
                    </div>
                  )}

                  {thresholdNum !== null && (
                    <p className="text-[11px] text-text-muted mt-1 font-mono">
                      Threshold: {thresholdNum.toFixed(4)}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          <p className="text-[11px] text-text-muted flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-sage-600 flex-shrink-0" />
            <span>Uncalibrated scores assist triage and never replace licensed clinician review.</span>
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-forest">Prepared Target Diseases</p>
          <div className="grid grid-cols-2 gap-2">
            {labels.map((lbl) => (
              <div
                key={lbl}
                className="p-2.5 rounded-lg bg-warm-50 border border-warm-200 text-xs flex justify-between"
              >
                <span className="text-forest font-medium">{lbl}</span>
                <span className="font-mono text-text-muted">—</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
