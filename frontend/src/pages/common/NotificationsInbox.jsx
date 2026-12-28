import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check, Trash2, RefreshCw, AlertCircle } from 'lucide-react'
import { notificationsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function NotificationsInbox({ title = 'Notifications', subtitle = 'Updates and clinical alerts' }) {
  usePageHeader(title)
  const navigate = useNavigate()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchNotifications = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const res = await notificationsApi.list({ limit: 50 }, { signal })
      if (signal?.aborted) return
      setNotifications(res.data?.notifications || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setNotifications([])
      setError(err.response?.data?.message || 'Unable to load notifications.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchNotifications(controller.signal)
    return () => controller.abort()
  }, [fetchNotifications])

  const handleMarkRead = async (n) => {
    try {
      if (!n.isRead) {
        await notificationsApi.markRead(n._id)
        setNotifications((prev) => prev.map((item) => (item._id === n._id ? { ...item, isRead: true } : item)))
        window.dispatchEvent(new Event('notifications:updated'))
      }
      if (n.link && n.link.startsWith('/')) {
        navigate(n.link)
      }
    } catch {
      // keep existing UI state on error
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark notifications as read.')
    }
  }

  const handleDelete = async (id, e) => {
    e.stopPropagation()
    try {
      await notificationsApi.delete(id)
      setNotifications((prev) => prev.filter((n) => n._id !== id))
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete notification.')
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest">{title}</h2>
          <p className="text-sm text-text-secondary">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={notifications.every((n) => n.isRead)}
            className="btn-secondary min-h-[40px] btn-sm disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>Mark All Read</span>
          </button>
          <button
            type="button"
            onClick={() => fetchNotifications()}
            className="btn-secondary min-h-[40px] btn-sm"
            aria-label="Refresh notifications"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => fetchNotifications()} className="btn-secondary min-h-[36px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {loading ? (
          <div className="card p-8 text-center text-text-muted text-sm bg-white border border-warm-300">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="card p-10 text-center text-text-muted text-sm bg-white border border-warm-300">
            No notifications right now.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n._id}
              onClick={() => handleMarkRead(n)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleMarkRead(n)}
              className={`card p-4 bg-white border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                n.isRead ? 'border-warm-200 opacity-80' : 'border-sage-400 shadow-sm'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    n.isRead ? 'bg-warm-100 text-text-muted' : 'bg-sage-100 text-sage-600'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-forest">{n.title}</p>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-sage-600 flex-shrink-0" />}
                  </div>
                  <p className="text-sm text-text-secondary mt-0.5 leading-relaxed">{n.message}</p>
                  <span className="text-xs text-text-muted mt-1.5 block font-mono">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => handleDelete(n._id, e)}
                className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-text-muted hover:text-rose-600 hover:bg-rose-50 flex-shrink-0"
                aria-label="Delete notification"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
