import { useEffect, useState, useCallback } from 'react'
import { Search, RefreshCw, AlertCircle } from 'lucide-react'
import { adminApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function AuditLogs() {
  usePageHeader('Audit Logs', '/admin/dashboard')

  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.auditLogs({ category, search, limit: 100 })
      if (res.data?.success) {
        setLogs(res.data.logs || [])
      }
    } catch (err) {
      setLogs([])
      setError(err.response?.data?.message || 'Unable to load audit logs.')
    } finally {
      setLoading(false)
    }
  }, [category, search])

  useEffect(() => {
    const t = setTimeout(() => fetchLogs(), 250)
    return () => clearTimeout(t)
  }, [fetchLogs])

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px] max-w-xl">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search action or actor name..."
              className="input pl-9 pr-4 py-2 text-sm min-h-[44px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input min-h-[44px] text-sm w-44"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            <option value="AUTH">AUTH</option>
            <option value="USER">USER</option>
            <option value="EXAMINATION">EXAMINATION</option>
            <option value="PATIENT">PATIENT</option>
            <option value="SCAN">SCAN</option>
            <option value="REPORT">REPORT</option>
            <option value="SYSTEM">SYSTEM</option>
          </select>
        </div>

        <button type="button" onClick={fetchLogs} className="btn-secondary min-h-[44px] text-sm px-3.5">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={fetchLogs} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Category</th>
                <th>Actor</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-text-muted text-sm">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-text-muted text-sm">
                    No audit log entries matched.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td className="text-xs text-text-secondary font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="font-mono text-xs font-semibold text-forest">{log.action}</td>
                    <td><span className="badge badge-sage text-xs">{log.category}</span></td>
                    <td>
                      <p className="font-semibold text-forest text-xs">{log.actorName || 'System'}</p>
                      <span className="text-xs text-text-muted font-mono">{log.actorRole}</span>
                    </td>
                    <td className="text-xs font-mono text-text-secondary">
                      {log.targetModel || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
