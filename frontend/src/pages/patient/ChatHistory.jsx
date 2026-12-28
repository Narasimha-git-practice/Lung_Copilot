import { MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function ChatHistory() {
  usePageHeader('Chat History', '/patient/home')

  return (
    <div className="p-4 sm:p-6 max-w-3xl space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest">Previous Conversations</h2>
          <p className="text-sm text-text-secondary">
            Conversation persistence begins once the external Medical VQA service is connected.
          </p>
        </div>

        <Link to="/patient/ai-chat" className="btn-primary min-h-[44px] text-sm px-4">
          <MessageSquare className="w-4 h-4" />
          <span>Open AI Chat</span>
        </Link>
      </div>

      <div className="card p-10 text-center text-text-secondary text-sm bg-white border border-warm-300 space-y-2">
        <p className="font-semibold text-forest">No stored chat conversations</p>
        <p className="text-xs text-text-muted">
          Conversations are not persisted while the external VQA provider status is <span className="font-mono">not_configured</span>.
        </p>
      </div>
    </div>
  )
}
