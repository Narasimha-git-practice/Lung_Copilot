/**
 * StatusBadge — displays a color-coded status pill.
 *
 * @param {{ status: 'connected'|'disconnected'|'healthy'|'error'|'pending'|string, label?: string }} props
 */
export default function StatusBadge({ status, label }) {
  const variants = {
    connected:    'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    healthy:      'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    disconnected: 'bg-red-500/20 text-red-400 border border-red-500/30',
    error:        'bg-red-500/20 text-red-400 border border-red-500/30',
    pending:      'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    checking:     'bg-blue-500/20 text-blue-400 border border-blue-500/30',
    default:      'bg-slate-500/20 text-slate-400 border border-slate-500/30',
  }

  const dotColors = {
    connected:    'bg-emerald-400',
    healthy:      'bg-emerald-400',
    disconnected: 'bg-red-400',
    error:        'bg-red-400',
    pending:      'bg-amber-400',
    checking:     'bg-blue-400',
    default:      'bg-slate-400',
  }

  const key = status?.toLowerCase() in variants ? status?.toLowerCase() : 'default'

  return (
    <span className={`status-pill ${variants[key]}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[key]} ${key === 'checking' ? 'animate-pulse' : ''}`} />
      {label || status}
    </span>
  )
}
