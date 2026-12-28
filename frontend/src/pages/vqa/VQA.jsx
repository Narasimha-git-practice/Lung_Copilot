/**
 * VQA — Interactive Visual Question Answering for Radiographic Studies.
 * Styled in Sage Green & Warm White clinical design system.
 */

import { useState, useRef, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  MessageSquare, Send, Bot, User, Loader2,
  ScanLine, Sparkles, RotateCcw, Copy, ThumbsUp, ThumbsDown,
  Check, AlertTriangle, FileText, ArrowRight
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'

/* ─── Clinical AI Knowledge Base ───────────────────────────────── */
const EXAMPLE_QUESTIONS = [
  'Is there any consolidation in the right lung?',
  'What is the extent of the pleural effusion?',
  'Are there any pulmonary nodules present?',
  'Is the cardiac silhouette normal?',
  'What is the likelihood of malignancy?',
  'Are there signs of pneumothorax?',
]

const AI_RESPONSES = {
  default: "Based on the radiographic analysis, notable lung parenchymal patterns have been registered. Clinical correlation with arterial blood gases and patient symptomology is advised. Further confirmatory cross-sectional CT imaging is recommended if symptoms persist.",
  consolidation: "Radiographic features exhibit focal patchy consolidation localized within the right upper lobe with increased radio-opacity and subtle air bronchograms. Differential diagnoses include acute lobar bacterial pneumonia, atelectasis, or aspiration.",
  nodule: "A discrete pulmonary opacity measuring approximately 2.3 cm is visible in the right peripheral apical segment with irregular/spiculated borders. Recommend high-resolution chest CT (HRCT) with contrast to characterize architectural distortions.",
  pleural: "No blunting of the bilateral costophrenic sulci or cardiophrenic angles is detected. There is no evidence of significant pleural effusion or hemothorax in either hemithorax.",
  cardiac: "The cardiothoracic ratio is approximately 0.51, representing borderline cardiac silhouette prominence without overt congestive pulmonary vascular cephalization. Serial echocardiogram recommended if heart failure is suspected.",
  malignancy: "Dual-stream neural classifier evaluation indicates: High Suspicion of Malignancy (Primary confidence 61.4%, Benign nodule differential 23.1%, Normal baseline 12.0%, Adenocarcinoma marker 3.5%). Priority MDT / thoracic oncology referral suggested.",
  pneumothorax: "Both lung fields remain appropriately expanded with visible bronchovascular markings extending to the peripheral pleural surfaces bilaterally. No visceral pleural line separation or pneumothorax is seen.",
}

function getAIResponse(question) {
  const q = question.toLowerCase()
  if (q.includes('consolidat'))  return AI_RESPONSES.consolidation
  if (q.includes('nodule') || q.includes('mass')) return AI_RESPONSES.nodule
  if (q.includes('pleural') || q.includes('effusion')) return AI_RESPONSES.pleural
  if (q.includes('cardiac') || q.includes('heart')) return AI_RESPONSES.cardiac
  if (q.includes('malignancy') || q.includes('cancer') || q.includes('malignant')) return AI_RESPONSES.malignancy
  if (q.includes('pneumothorax')) return AI_RESPONSES.pneumothorax
  return AI_RESPONSES.default
}

/* ─── Message Bubble ──────────────────────────────────────────── */
function Bubble({ msg }) {
  const [copied, setCopied] = useState(false)

  const copyText = () => {
    navigator.clipboard.writeText(msg.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (msg.role === 'ai') {
    return (
      <div className="flex items-start gap-3.5 animate-slide-up max-w-3xl">
        <div className="w-8 h-8 rounded-xl bg-[#E8F0E5] border border-[#DCE5D8] text-[#4D7C5B] flex items-center justify-center flex-shrink-0 font-semibold shadow-xs">
          <Bot className="w-4 h-4" />
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="bg-[#F3F5EF] border border-[#E8EDE5] text-[#29382E] rounded-2xl rounded-tl-sm p-4 text-sm leading-relaxed shadow-xs">
            {msg.loading ? (
              <span className="flex items-center gap-2.5 text-[#5E6B60]">
                <Loader2 className="w-4 h-4 animate-spin text-[#4D7C5B]" />
                <span className="font-medium text-xs">Analyzing pulmonary parenchyma and segment contours…</span>
              </span>
            ) : (
              <p className="whitespace-pre-line">{msg.text}</p>
            )}
          </div>
          {!msg.loading && (
            <div className="flex items-center gap-3 pl-1 text-[11px] text-[#788278]">
              <span>{msg.time}</span>
              <button
                onClick={copyText}
                className="flex items-center gap-1 hover:text-[#29382E] transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-[#357A4A]" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button className="hover:text-[#29382E] transition-colors cursor-pointer">
                <ThumbsUp className="w-3 h-3" />
              </button>
              <button className="hover:text-[#29382E] transition-colors cursor-pointer">
                <ThumbsDown className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3.5 justify-end animate-slide-up max-w-3xl ml-auto">
      <div className="space-y-1 text-right">
        <div className="bg-[#4D7C5B] text-white rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed shadow-sm">
          <p>{msg.text}</p>
        </div>
        <span className="text-[11px] text-[#788278] pr-1 inline-block">{msg.time}</span>
      </div>
      <div className="w-8 h-8 rounded-xl bg-[#29382E] text-white flex items-center justify-center flex-shrink-0 font-semibold shadow-xs">
        <User className="w-4 h-4" />
      </div>
    </div>
  )
}

export default function VQA() {
  const { scanId } = useParams()
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'ai',
      text: `Hello, Doctor. I am your Lung Diagnostic Co-Pilot AI Assistant. I can assist with anatomical analysis, lesion measurements, opacities, pleural conditions, or malignancy risk scores for this radiograph${scanId ? ` (Study ID: #${scanId?.slice(-6)})` : ''}. Select a suggested inquiry below or ask a specific question.`,
      time: 'Just now',
      loading: false,
    }
  ])
  const [input, setInput]     = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (text) => {
    const q = text.trim()
    if (!q || sending) return

    const time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    const userMsg = { id: Date.now(), role: 'user', text: q, time }
    const loadingMsg = { id: Date.now() + 1, role: 'ai', text: '', time, loading: true }

    setMessages(m => [...m, userMsg, loadingMsg])
    setInput('')
    setSending(true)

    // Simulate AI response delay
    await new Promise(r => setTimeout(r, 1000 + Math.random() * 600))

    const response = getAIResponse(q)
    setMessages(m => m.map(msg =>
      msg.id === loadingMsg.id
        ? { ...msg, text: response, loading: false }
        : msg
    ))
    setSending(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  const clearChat = () => {
    setMessages([{
      id: Date.now(),
      role: 'ai',
      text: 'Session reset. What radiological feature or finding would you like to explore next?',
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      loading: false,
    }])
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAF5]">
      <Navbar
        title="Radiological Visual Q&A"
        backTo={scanId ? `/scans/${scanId}` : '/scans'}
        actions={
          <button
            onClick={clearChat}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#DCE5D8] text-[#5E6B60] hover:text-[#29382E] rounded-xl text-xs font-semibold hover:bg-[#F3F5EF] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Dialogue</span>
          </button>
        }
      />

      <div className="flex-1 flex overflow-hidden p-4 md:p-6 gap-5">

        {/* ─── Chat Panel ─────────────────────────────────────── */}
        <div className="flex-1 flex flex-col bg-white border border-[#E8EDE5] rounded-2xl shadow-sm overflow-hidden">

          {/* Header Bar */}
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-[#E8EDE5] bg-white flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] border border-[#DCE5D8] flex items-center justify-center text-[#4D7C5B]">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#29382E]">Radiological Co-Pilot Assistant</p>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#357A4A]" />
                  <span className="text-xs font-medium text-[#357A4A]">Clinical Inference Engine Ready</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-[#E8F0E5] text-[#29382E] border border-[#DCE5D8] rounded-full text-xs font-semibold">
                High-Resolution VQA
              </span>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FAFAF5]">
            {messages.map(msg => <Bubble key={msg.id} msg={msg} />)}
            <div ref={bottomRef} />
          </div>

          {/* Suggested Prompts */}
          <div className="px-6 py-3.5 border-t border-[#E8EDE5] bg-white flex-shrink-0">
            <p className="text-xs font-semibold text-[#5E6B60] mb-2.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4D7C5B]" />
              <span>Recommended Physician Inquiries:</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUESTIONS.map(q => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  disabled={sending}
                  className="text-xs px-3 py-1.5 rounded-full bg-[#E8F0E5] text-[#29382E] border border-[#DCE5D8] hover:bg-[#D4E4CF] hover:border-[#A7C4A0] transition-colors font-medium text-left cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Input Box */}
          <div className="p-4 border-t border-[#E8EDE5] bg-white flex items-end gap-3 flex-shrink-0">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a clinical question about this chest radiograph... (Press Enter to transmit)"
              disabled={sending}
              className="flex-1 bg-[#FAFAF5] border border-[#C9D6C5] rounded-xl px-4 py-3 text-sm text-[#29382E] placeholder-[#788278] focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none resize-none transition-all"
              style={{ minHeight: '44px', maxHeight: '120px' }}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || sending}
              className="h-11 px-5 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] disabled:bg-[#DCE5D8] disabled:text-[#788278] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Ask AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ─── Sidebar Study Info ──────────────────────────────── */}
        <div className="w-72 flex-shrink-0 flex flex-col gap-4">

          {/* Current Scan */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-5 shadow-sm">
            <div className="flex items-center gap-2.5 mb-3">
              <ScanLine className="w-4 h-4 text-[#4D7C5B]" />
              <p className="text-xs font-bold text-[#29382E] uppercase tracking-wider">Active Study</p>
            </div>

            <p className="font-mono text-xs text-[#5E6B60] mb-3 bg-[#F3F5EF] p-2 rounded-lg border border-[#E8EDE5]">
              {scanId ? `UID: #${scanId.slice(-10)}` : 'CXR-PA-2026-0941'}
            </p>

            <p className="text-xs text-[#5E6B60] mb-4">
              PA View Chest Radiograph with localized pulmonary opacity and peripheral margin evaluation.
            </p>

            <Link
              to={scanId ? `/scans/${scanId}` : '/scans'}
              className="w-full py-2.5 px-3 bg-[#E8F0E5] hover:bg-[#D4E4CF] text-[#29382E] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#DCE5D8]"
            >
              <span>Inspect PACS Study</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Diagnostic References */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-5 shadow-sm flex-1">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-[#4D7C5B]" />
              <p className="text-xs font-bold text-[#29382E] uppercase tracking-wider">Clinical Guidance</p>
            </div>

            <div className="space-y-2.5 text-xs text-[#5E6B60]">
              <div className="p-3 bg-[#FAFAF5] border border-[#E8EDE5] rounded-xl">
                <span className="font-semibold text-[#29382E] block mb-1">Density & Opacity</span>
                <span>Inquire about lobar consolidations, ground glass opacities, and air-space disease.</span>
              </div>
              <div className="p-3 bg-[#FAFAF5] border border-[#E8EDE5] rounded-xl">
                <span className="font-semibold text-[#29382E] block mb-1">Pleural & Mediastinum</span>
                <span>Evaluate costophrenic angles, cardiothoracic ratio, and tracheal alignment.</span>
              </div>
            </div>
          </div>

          {/* Regulatory Notice */}
          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs leading-relaxed flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#D97706] flex-shrink-0 mt-0.5" />
            <p>
              AI-assisted radiological insights are supplementary diagnostic tools designed to support licensed medical practitioners. Not a standalone primary diagnostic determinant.
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}
