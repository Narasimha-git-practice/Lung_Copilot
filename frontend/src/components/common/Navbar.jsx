import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function Navbar({ title, backTo, actions }) {
  const navigate = useNavigate()
  const { user } = useAuth()

  return (
    <header
      className="flex items-center justify-between px-6 py-3.5 flex-shrink-0 bg-white"
      style={{
        borderBottom: '1px solid var(--color-border-subtle)',
      }}
    >
      <div className="flex items-center gap-3">
        {backTo && (
          <button
            onClick={() => navigate(backTo)}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors bg-warm-100 hover:bg-sage-100 text-forest"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div>
          <h1 className="text-lg font-bold text-forest leading-tight">{title}</h1>
          {user && (
            <p className="text-xs text-text-muted mt-0.5 font-medium">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · St. Jude Pulmonary Center
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {actions}
        <button
          className="w-9 h-9 rounded-lg flex items-center justify-center relative bg-warm-100 hover:bg-sage-100 text-sage-600 transition-colors border border-warm-300"
          title="Clinical Alerts"
        >
          <Bell className="w-4 h-4" />
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full"
            style={{ background: 'var(--color-error)' }}
          />
        </button>
      </div>
    </header>
  )
}
