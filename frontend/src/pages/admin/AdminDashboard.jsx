import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, UserCheck, ScanLine, Clock, AlertTriangle,
  Activity, Shield, CheckCircle, UserPlus,
  RefreshCw, FileText, AlertCircle,
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function AdminDashboard() {
  usePageHeader(
    'Admin Dashboard',
    null,
    <Link to="/admin/doctors" className="btn-primary min-h-[40px] btn-sm text-xs px-3.5">
      <UserPlus className="w-3.5 h-3.5" />
      <span>Manage Doctors</span>
    </Link>
  )

  const [stats, setStats] = useState({
    totalDoctors: 0,
    activeDoctors: 0,
    totalPatients: 0,
    totalScans: 0,
    pendingRequests: 0,
    completedExaminations: 0,
    criticalCases: 0,
    totalReports: 0,
  })
  const [recentActivity, setRecentActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.dashboard()
      if (res.data?.success) {
        setStats(res.data.stats)
        setRecentActivity(res.data.recentActivity || [])
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load system dashboard metrics.')
      setRecentActivity([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div className="card p-5 bg-white border border-warm-300 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 border border-sage-200 flex-shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-forest">System Administration</h2>
            <p className="text-sm text-text-secondary mt-0.5">
              Account management, read-only clinical oversight, and audit logs
            </p>
          </div>
        </div>
        <button type="button" onClick={fetchDashboard} className="btn-secondary min-h-[44px] text-sm px-4">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={fetchDashboard} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      {/* 8 Real Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Doctors', value: stats.totalDoctors, sub: `${stats.activeDoctors} active`, icon: UserCheck, color: 'text-forest' },
          { label: 'Total Patients', value: stats.totalPatients, sub: 'Registered patient accounts', icon: Users, color: 'text-forest' },
          { label: 'Total X-rays', value: stats.totalScans, sub: 'Stored in MongoDB GridFS', icon: ScanLine, color: 'text-forest' },
          { label: 'Pending Requests', value: stats.pendingRequests, sub: 'Awaiting physician action', icon: Clock, color: 'text-amber-700' },
          { label: 'Completed Exams', value: stats.completedExaminations, sub: 'Finished consultations', icon: CheckCircle, color: 'text-forest' },
          { label: 'Critical Cases', value: stats.criticalCases, sub: 'Flagged critical in charts', icon: AlertTriangle, color: 'text-rose-600' },
          { label: 'Total Reports', value: stats.totalReports, sub: 'Drafts & finalized', icon: FileText, color: 'text-forest' },
          { label: 'Active Doctors', value: stats.activeDoctors, sub: 'Available for requests', icon: Activity, color: 'text-forest' },
        ].map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="card p-5 bg-white border border-warm-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-secondary">{label}</span>
              <div className="w-9 h-9 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600">
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className={`text-2xl font-bold mt-2 ${color}`}>{loading ? '—' : value}</p>
            <p className="text-xs text-text-secondary mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Recent Audit Activity */}
      <div className="card p-5 bg-white border border-warm-300 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-forest">Recent Activity</h3>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-sage-600 hover:underline">
            View Audit Logs →
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-text-muted">Loading recent activity...</p>
        ) : recentActivity.length === 0 ? (
          <p className="text-sm text-text-muted">No recorded system events yet.</p>
        ) : (
          <div className="divide-y divide-warm-100">
            {recentActivity.map((log) => (
              <div key={log._id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-forest">{log.action}</span>
                  <span className="text-text-secondary">
                    {' '}by {log.actorName || 'System'} ({log.actorRole || 'system'})
                  </span>
                </div>
                <span className="font-mono text-text-muted">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
