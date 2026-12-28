/**
 * VQA — Study-specific Visual Question Answering interface for Doctors.
 * Strictly binds to real scan metadata and returns honest `not_configured` status
 * until a Python VQA HTTP service is connected.
 */
import { useState, useRef, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Send, Bot, User, Loader2, ScanLine, RotateCcw,
  AlertCircle, ArrowRight,
} from 'lucide-react'
import { scansApi, vqaApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function VQA({ scanIdOverride, patientIdContext }) {
  const params = useParams()
  const scanId = scanIdOverride || params.scanId || params.id || null
  const bottomRef = useRef(null)

  const [scan, setScan] = useState(null)
  const [providerStatus, setProviderStatus] = useState('checking') // checking | configured | not_configured | error
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  usePageHeader(
    'Study AI Assistant (VQA)',
    scanId && patientIdContext
      ? `/doctor/patients/${patientIdContext}/scans/${scanId}`
      : scanId
        ? `/scans/${scanId}`
        : '/doctor/scan-history'
  )

  useEffect(() => {
    const controller = new AbortController()
    setScan(null)
    setMessages([])
    setError('')

    const loadContext = async () => {
      try {
        const statusRes = await vqaApi.status()
        setProviderStatus(statusRes.data?.vqaConfigured ? 'configured' : 'not_configured')
      } catch {
        setProviderStatus('error')
      }

      if (scanId) {
        try {
          const sRes = await scansApi.get(scanId, { signal: controller.signal })
          setScan(sRes.data?.scan || null)
        } catch (err) {
          if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
            setError(err.response?.data?.error?.message || 'Unable to load bound study metadata.')
          }
        }
      }
    }

    loadContext()
    return () => controller.abort()
  }, [scanId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (e) => {
    e.preventDefault()
    const q = input.trim()
    if (!q || sending) return

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text: q, time }])
    setInput('')
    setSending(true)
    setError('')

    try {
      const target = scanId || 'general'
      const res = await vqaApi.ask(target, q)
      if (res.data?.status === 'not_configured') {
        setProviderStatus('not_configured')
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'ai',
            status: 'not_configured',
            text:
              res.data?.message ||
              'Medical VQA provider is not configured. No automated study answers are available.',
            time,
          },
        ])
      } else if (res.data?.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'ai',
            text: res.data.answer,
            time,
          },
        ])
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to contact VQA service.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 card bg-white border border-warm-300 flex flex-col min-h-[520px] max-h-[75vh] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-warm-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-forest">Study Question Answering</p>
              <p className="text-xs text-text-secondary">
                {providerStatus === 'configured'
                  ? 'External VQA service connected'
                  : providerStatus === 'not_configured'
                    ? 'Provider status: Not Configured'
                    : providerStatus === 'error'
                      ? 'Service unreachable'
                      : 'Checking provider...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMessages([])}
            className="btn-secondary min-h-[38px] text-xs px-3"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAFAF5]">
          {providerStatus === 'not_configured' && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold">Medical VQA Service Not Configured</p>
              <p>
                Connect a Python VQA HTTP endpoint on the backend to enable study-grounded Q&A. Placeholder answers will never be fabricated.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="py-12 text-center text-sm text-text-muted">
              {scan
                ? `No messages yet for study "${scan.originalFilename}".`
                : 'Open a specific patient study to ask questions bound to that radiograph.'}
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
              >
                {msg.role === 'ai' && (
                  <div className="w-8 h-8 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#4D7C5B] text-white'
                      : 'bg-white border border-warm-300 text-forest'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span className="block text-[11px] opacity-75 mt-1">{msg.time}</span>
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-forest text-white flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="p-4 border-t border-warm-200 bg-white flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || providerStatus === 'not_configured'}
            placeholder={
              providerStatus === 'not_configured'
                ? 'VQA provider not configured by administrator'
                : 'Ask a clinical question about this study...'
            }
            className="input flex-1 text-sm min-h-[44px]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || providerStatus === 'not_configured'}
            className="btn-primary min-h-[44px] px-4 text-sm"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>Send</span>
          </button>
        </form>
      </div>

      {/* Contextual Study Panel */}
      <div className="lg:col-span-4 space-y-4">
        <div className="card p-5 bg-white border border-warm-300 space-y-3">
          <div className="flex items-center gap-2 text-forest font-bold text-sm">
            <ScanLine className="w-4 h-4 text-sage-600" />
            <span>Bound Study Context</span>
          </div>
          {scan ? (
            <>
              <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 text-xs space-y-1">
                <p className="font-semibold text-forest">{scan.patientId?.name}</p>
                <p className="font-mono text-text-secondary">{scan.patientId?.patientId}</p>
                <p className="font-mono text-forest pt-1 break-all">{scan.originalFilename}</p>
              </div>
              <Link
                to={
                  patientIdContext
                    ? `/doctor/patients/${patientIdContext}/scans/${scan._id}`
                    : `/scans/${scan._id}`
                }
                className="btn-secondary min-h-[44px] w-full justify-center text-xs"
              >
                <span>Open Radiograph Viewer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </>
          ) : (
            <p className="text-xs text-text-secondary">
              No individual scan bound. Navigate from a patient chart or radiograph study to bind clinical context.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
