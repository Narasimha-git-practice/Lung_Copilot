import { useState } from 'react'
import { MessageSquare, Send, Bot, User, AlertCircle, Info } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { vqaApi } from '../../services/api'

export default function AIChatAssistant() {
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'Hello! I am your AI Medical Information Assistant. I can help answer general questions about lung health, chest X-rays, and medical terminology. How can I assist you today?',
      time: 'Just now',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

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

    try {
      // Connect to modular VQA / Chatbot API
      const res = await vqaApi.ask('patient-chat', userMsg.text)

      if (res.data?.status === 'not_configured') {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: 'The medical AI service provider is currently not configured by the system administrator. For medical concerns or specific diagnostic questions, please send an examination request directly to an attending physician.',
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
      // Return honest not_configured status, never generate fake medical answers
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'The external AI chatbot service is currently offline or not configured. Please consult with your doctor directly through the "Find Doctors" section.',
          status: 'not_configured',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <PatientLayout title="AI Health Chat Assistant">
      <div className="p-6 max-w-3xl h-[calc(100vh-80px)] flex flex-col space-y-4">

        {/* Clinical Disclaimer */}
        <div className="p-3 bg-warm-100 border border-warm-300 rounded-xl text-xs text-text-secondary flex items-center gap-2">
          <Info className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span>
            This AI assistant provides educational health information only and is not a substitute for professional medical diagnosis or emergency care.
          </span>
        </div>

        {/* Chat History Box */}
        <div className="flex-1 card p-4 bg-white border border-warm-300 shadow-card overflow-y-auto space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-3 max-w-[85%] ${
                  m.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                    m.sender === 'user'
                      ? 'bg-sage-600 text-white'
                      : 'bg-warm-100 text-sage-700'
                  }`}
                >
                  {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div
                  className={
                    m.sender === 'user'
                      ? 'chat-bubble-user text-xs leading-relaxed'
                      : 'chat-bubble-ai text-xs leading-relaxed space-y-1'
                  }
                >
                  <p>{m.text}</p>
                  {m.status === 'not_configured' && (
                    <span className="badge badge-amber text-[9px] mt-1 inline-flex">
                      AI Provider Not Configured
                    </span>
                  )}
                  <span className={`text-[10px] block text-right mt-1 ${m.sender === 'user' ? 'text-white/70' : 'text-text-muted'}`}>
                    {m.time}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 max-w-[85%]">
                <div className="w-8 h-8 rounded-full bg-warm-100 flex items-center justify-center text-sage-700 text-xs">
                  <Bot className="w-4 h-4 animate-pulse" />
                </div>
                <div className="chat-bubble-ai text-xs text-text-muted">
                  Consulting knowledge base...
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            placeholder="Type your lung health question (e.g. What does consolidation mean on an X-ray?)..."
            className="flex-1 text-xs py-2.5 px-4"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn-primary text-xs font-semibold px-4"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>

      </div>
    </PatientLayout>
  )
}

