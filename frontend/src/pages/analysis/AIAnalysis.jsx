/**
 * AIAnalysis — Honest AI provider configuration & status overview.
 * Keeps DenseNet-121 classification, Grad-CAM localization, and Medical VQA
 * strictly independent.
 */
import { useEffect, useState } from 'react'
import { Brain, Layers, MessageSquare, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react'
import { predictionsApi, vqaApi, getApiErrorMessage } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function AIAnalysis() {
  usePageHeader('AI Provider Status')
  const [loading, setLoading] = useState(true)
  const [predStatus, setPredStatus] = useState(null)
  const [vqaStatus, setVqaStatus] = useState(null)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [pRes, vRes] = await Promise.all([predictionsApi.status(), vqaApi.status()])
      setPredStatus(pRes.data)
      setVqaStatus(vRes.data)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to query AI provider status from backend.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="p-4 sm:p-6 max-w-5xl space-y-5">
      <div className="card p-5 bg-white border border-warm-300 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-sage-100 text-sage-600 flex items-center justify-center">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-forest">Modular AI Microservice Interfaces</h2>
            <p className="text-xs text-text-secondary">
              Independent readiness for DenseNet-121 classification, Grad-CAM heatmaps, and Medical VQA
            </p>
          </div>
        </div>
        <button type="button" onClick={load} className="btn-secondary min-h-[44px] text-xs">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {predStatus && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* DenseNet-121 */}
            <div className="card p-5 bg-white border border-warm-300 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-forest flex items-center gap-1.5">
                  <Brain className="w-4 h-4 text-sage-600" />
                  <span>DenseNet-121 Classifier</span>
                </h3>
                <span className={`badge ${predStatus.densenetConfigured ? 'badge-green' : 'badge-amber'}`}>
                  {predStatus.densenetStatus || (predStatus.densenetConfigured ? 'configured' : 'not_configured')}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {predStatus.densenetConfigured
                  ? 'External classification service URL (POST /predict) is registered.'
                  : 'No Python HTTP classification URL configured. Set DENSENET_SERVICE_URL when ready.'}
              </p>
              <p className="text-xs text-forest font-medium pt-1">
                Labels: {(predStatus.supportedLabels || []).join(', ')}
              </p>
            </div>

            {/* Grad-CAM */}
            <div className="card p-5 bg-white border border-warm-300 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-forest flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-sage-600" />
                  <span>Grad-CAM Overlays</span>
                </h3>
                <span className={`badge ${predStatus.gradcamConfigured ? 'badge-green' : 'badge-amber'}`}>
                  {predStatus.gradcamStatus || (predStatus.gradcamConfigured ? 'configured' : 'not_configured')}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {predStatus.gradcamConfigured
                  ? 'External Grad-CAM heatmap endpoint (POST /gradcam) is registered.'
                  : 'No Grad-CAM URL configured. Set GRADCAM_SERVICE_URL independently from DenseNet.'}
              </p>
              <p className="text-xs text-forest font-medium pt-1">
                Format: PNG binary per target disease
              </p>
            </div>

            {/* Medical VQA */}
            <div className="card p-5 bg-white border border-warm-300 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-forest flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-sage-600" />
                  <span>Medical VQA</span>
                </h3>
                <span className={`badge ${vqaStatus?.vqaConfigured ? 'badge-green' : 'badge-amber'}`}>
                  {vqaStatus?.status || (vqaStatus?.vqaConfigured ? 'configured' : 'not_configured')}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {vqaStatus?.vqaConfigured
                  ? 'External Medical VQA service URL is registered.'
                  : 'No Python HTTP VQA service URL configured. Set VQA_SERVICE_URL when ready.'}
              </p>
            </div>
          </div>

          <div className="card p-4 bg-warm-50 border border-warm-200 text-xs text-text-secondary flex flex-wrap items-center justify-between gap-3">
            {predStatus.calibrationNotice && (
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sage-600 flex-shrink-0" />
                <span>{predStatus.calibrationNotice}</span>
              </span>
            )}
            <span className="font-mono text-forest">
              Inference timeout: {predStatus.inferenceTimeoutMs || 15000} ms (client budget:{' '}
              {predStatus.recommendedClientTimeoutMs || 20000} ms)
            </span>
          </div>
        </>
      )}
    </div>
  )
}
