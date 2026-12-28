import { useState, useEffect } from 'react'
import { Bell, Check, Trash2, RefreshCw } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { notificationsApi } from '../../services/api'

export default function PatientNotifications() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      const res = await notificationsApi.list({ limit: 50 })
      if (res.data?.success) {
        setNotifications(res.data.notifications || [])
      }
    } catch (err) {
      console.warn('Error fetching notifications:', err.message)
      setNotifications([
        {
          _id: '1',
          type: 'REQUEST_ACCEPTED',
          title: 'Examination Request Accepted',
          message: 'Dr. Jane Smith, MD has accepted your examination request. Please proceed to upload your chest X-ray.',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [])

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      )
    } catch (err) {}
  }

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    } catch (err) {}
  }

  return (
    <PatientLayout title="My Notifications & Health Updates">
      <div className="p-6 max-w-3xl space-y-6">

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-forest">Notifications Inbox</h2>
            <p className="text-xs text-text-secondary">Updates from your doctors on examination requests and results</p>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleMarkAllRead} className="btn-secondary btn-sm">
              <Check className="w-3.5 h-3.5" />
              <span>Mark All as Read</span>
            </button>
            <button onClick={fetchNotifications} className="btn-secondary btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {loading ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              No notifications at this time.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n._id}
                onClick={() => !n.isRead && handleMarkRead(n._id)}
                className={`card p-4 bg-white border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  n.isRead ? 'border-warm-200 opacity-75' : 'border-sage-400 shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      n.isRead ? 'bg-warm-100 text-text-muted' : 'bg-sage-100 text-sage-600'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className={`text-xs font-bold ${n.isRead ? 'text-forest' : 'text-sage-800'}`}>
                        {n.title}
                      </p>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-sage-600" />}
                    </div>
                    <p className="text-xs text-text-secondary mt-1">{n.message}</p>
                    <span className="text-[10px] text-text-muted mt-2 block font-mono">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </PatientLayout>
  )
}

