/**
 * AIAnalysis — Honest AI provider configuration & status overview.
 * Replaces old mock GPU cluster / hardcoded percentage demo.
 */
import { useEffect, useState } from 'react'
import { Brain, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react'
import { predictionsApi, vqaApi } from '../../services/api'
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
      setError(err.response?.data?.error?.message || 'Unable to query AI provider status from backend.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-5">
      <div className="card p-5 bg-white border border-warm-300 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-sage-100 text-sage-600 flex items-center justify-center">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-forest">Modular AI Microservice Interfaces</h2>
            <p className="text-xs text-text-secondary">
              Classification, Grad-CAM localization, and Medical VQA service readiness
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5 bg-white border border-warm-300 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-forest">DenseNet-121 & Grad-CAM</h3>
              <span className={`badge ${predStatus.densenetConfigured ? 'badge-green' : 'badge-amber'}`}>
                {predStatus.densenetConfigured ? 'Configured' : 'not_configured'}
              </span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              {predStatus.densenetConfigured
                ? 'External classification service URL is registered.'
                : 'No Python HTTP inference service URL configured. Set DENSENET_SERVICE_URL on the backend when ready.'}
            </p>
            <p className="text-xs text-forest font-medium pt-1">
              Target labels: {(predStatus.supportedLabels || []).join(', ')}
            </p>
          </div>

          <div className="card p-5 bg-white border border-warm-300 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-forest">Medical VQA Assistant</h3>
              <span className={`badge ${vqaStatus?.vqaConfigured ? 'badge-green' : 'badge-amber'}`}>
                {vqaStatus?.vqaConfigured ? 'Configured' : 'not_configured'}
              </span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              {vqaStatus?.vqaConfigured
                ? 'External Medical VQA service URL is registered.'
                : 'No Python HTTP VQA service URL configured. Set VQA_SERVICE_URL on the backend when ready.'}
            </p>
            {predStatus.calibrationNotice && (
              <p className="text-xs text-text-muted pt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-sage-600" />
                <span>{predStatus.calibrationNotice}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
