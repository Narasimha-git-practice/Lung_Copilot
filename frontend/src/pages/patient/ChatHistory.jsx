import { useState } from 'react'
import { Clock, MessageSquare, Trash2, ArrowRight } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { Link } from 'react-router-dom'

export default function ChatHistory() {
  const [sessions, setSessions] = useState([
    {
      id: 'session-1',
      title: 'Questions about chest radiograph preparation',
      preview: 'What should I wear for a PA chest radiograph? Do I need to remove jewelry?',
      date: 'Today, 2:30 PM',
      messagesCount: 4,
    },
    {
      id: 'session-2',
      title: 'Understanding pulmonary terminology',
      preview: 'What does "bilateral aeration" mean in a physician impression report?',
      date: 'Yesterday, 10:15 AM',
      messagesCount: 6,
    },
  ])

  return (
    <PatientLayout title="AI Assistant Chat History">
      <div className="p-6 max-w-3xl space-y-6">

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-forest">Previous Conversations</h2>
            <p className="text-xs text-text-secondary">
              Review your previous educational dialogues with the AI assistant
            </p>
          </div>

          <Link to="/patient/ai-chat" className="btn-primary btn-sm text-xs">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </Link>
        </div>

        <div className="space-y-3">
          {sessions.length === 0 ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              No previous chat history found.
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="card p-4 bg-white border border-warm-300 shadow-card flex items-center justify-between hover:border-sage-300 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0 mt-0.5">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-forest text-xs">{s.title}</h3>
                    <p className="text-xs text-text-secondary mt-0.5 line-clamp-1">{s.preview}</p>
                    <div className="flex items-center gap-3 mt-1.5 text-[10px] text-text-muted">
                      <span>{s.date}</span>
                      <span>·</span>
                      <span>{s.messagesCount} messages</span>
                    </div>
                  </div>
                </div>

                <Link to="/patient/ai-chat" className="btn-sm btn-outline text-xs py-1 px-2.5">
                  <span>Resume</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ))
          )}
        </div>

      </div>
    </PatientLayout>
  )
}

