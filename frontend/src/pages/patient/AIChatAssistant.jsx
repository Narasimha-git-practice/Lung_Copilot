import { useState, useEffect } from 'react'
import { Send, Bot, User, Info, AlertCircle } from 'lucide-react'
import { vqaApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function AIChatAssistant() {
  usePageHeader('AI Health Chat Assistant', '/patient/home')

  const [providerConfigured, setProviderConfigured] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    vqaApi
      .status()
      .then((res) => setProviderConfigured(Boolean(res.data?.vqaConfigured)))
      .catch(() => setProviderConfigured(false))
  }, [])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMsg = {
      sender: 'user',
      text: input.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)
    setError('')

    try {
      const res = await vqaApi.ask('patient-chat', userMsg.text)
      if (res.data?.status === 'not_configured') {
        setProviderConfigured(false)
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text:
              res.data?.message ||
              'The AI chat service is not configured. Please message a physician through Find a Doctor for clinical questions.',
            status: 'not_configured',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
      } else if (res.data?.answer) {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: res.data.answer,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to reach AI chat service.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl flex flex-col space-y-4">
      <div className="p-3.5 bg-warm-100 border border-warm-300 rounded-xl text-xs text-text-secondary flex items-start gap-2">
        <Info className="w-4 h-4 text-sage-600 flex-shrink-0 mt-0.5" />
        <span>
          Educational assistant only — never a substitute for physician evaluation.
          {providerConfigured === false && ' External AI provider is currently not configured.'}
        </span>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card p-4 bg-white border border-warm-300 shadow-card min-h-[340px] max-h-[60vh] overflow-y-auto space-y-4">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-sm text-text-muted">
            {providerConfigured === false
              ? 'AI provider is not configured on the server. Use Find a Doctor to request a consultation.'
              : 'Ask a general question about lung health or your chest radiograph process.'}
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3 max-w-[85%] ${m.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  m.sender === 'user' ? 'bg-sage-600 text-white' : 'bg-warm-100 text-sage-700'
                }`}
              >
                {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={
                  m.sender === 'user'
                    ? 'chat-bubble-user text-sm leading-relaxed'
                    : 'chat-bubble-ai text-sm leading-relaxed space-y-1'
                }
              >
                <p>{m.text}</p>
                {m.status === 'not_configured' && (
                  <span className="badge badge-amber text-xs mt-1 inline-flex">not_configured</span>
                )}
                <span className={`text-[11px] block text-right mt-1 ${m.sender === 'user' ? 'text-white/75' : 'text-text-muted'}`}>
                  {m.time}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          placeholder={
            providerConfigured === false
              ? 'AI provider not configured'
              : 'Type a general question...'
          }
          className="input flex-1 text-sm min-h-[44px]"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || providerConfigured === false}
        />
        <button
          type="submit"
          disabled={loading || !input.trim() || providerConfigured === false}
          className="btn-primary min-h-[44px] text-sm font-semibold px-4"
        >
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  )
}
