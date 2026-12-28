/**
 * Scans — Browse authorized radiographs with real server-backed listing,
 * separate upload/analysis/review statuses, and clean empty/error states.
 */
import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ScanLine, Search, Plus, Loader2, AlertCircle,
  User, Calendar, Trash2, Eye, RefreshCw,
  ChevronLeft, ChevronRight as ChevronRightIcon,
} from 'lucide-react'
import { scansApi } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { usePageHeader } from '../../components/common/PageHeaderContext'

const STATUS_OPTIONS = ['all', 'uploaded', 'queued', 'processing', 'complete', 'failed']

const STATUS_BADGE = {
  uploaded: 'badge-sage',
  queued: 'badge-amber',
  processing: 'badge-blue',
  complete: 'badge-green',
  failed: 'badge-red',
}

const REVIEW_BADGE = {
  unreviewed: { label: 'Awaiting Doctor Review', cls: 'badge-gray' },
  draft: { label: 'Draft Report', cls: 'badge-amber' },
  finalized_hidden: { label: 'Signed (Private)', cls: 'badge-sage' },
  finalized_shared: { label: 'Signed & Shared', cls: 'badge-green' },
  reviewed: { label: 'Report Released', cls: 'badge-green' },
  pending_review: { label: 'Shared for Review', cls: 'badge-amber' },
  private: { label: 'Private', cls: 'badge-gray' },
}

function fmtDate(d) {
  return d
    ? new Date(d).toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
}

function fmtBytes(b) {
  if (!b) return '—'
  return b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`
}

export default function Scans() {
  const navigate = useNavigate()
  const { user, isAdmin, isDoctor } = useAuth()
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const LIMIT = 10

  const uploadPath = isDoctor ? '/doctor/upload-xray' : '/patient/upload-xray'

  usePageHeader(
    isAdmin ? 'System Scans Overview (Read-Only)' : 'Radiograph Review Queue',
    null,
    isDoctor ? (
      <button
        type="button"
        className="btn-primary min-h-[44px] text-xs px-3.5 shadow-sm"
        onClick={() => navigate(uploadPath)}
      >
        <Plus className="w-4 h-4" />
        <span>Upload X-ray</span>
      </button>
    ) : null
  )

  const fetchScans = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const params = { limit: LIMIT, page, ...(status !== 'all' && { status }) }
      const res = await scansApi.list(params, { signal })
      const list = res.data?.scans || []
      const count = res.data?.total ?? list.length
      setScans(list)
      setTotal(count)
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setScans([])
      setTotal(0)
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Unable to load radiograph studies.')
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => {
    const controller = new AbortController()
    fetchScans(controller.signal)
    return () => controller.abort()
  }, [fetchScans])

  const handleDelete = async (id, e) => {
    e.stopPropagation()
    setActionError('')
    if (!window.confirm('Delete this radiograph record permanently?')) return
    try {
      await scansApi.delete(id)
      fetchScans()
    } catch (err) {
      setActionError(err.response?.data?.error?.message || 'Failed to delete radiograph.')
    }
  }

  const getInspectRoute = (scan) => {
    const pId = scan.patientId?._id || scan.patientId
    if (isDoctor && pId) {
      return `/doctor/patients/${pId}/scans/${scan._id}`
    }
    if (user?.role === 'patient') {
      return `/patient/scans/${scan._id}`
    }
    return `/admin/scans/${scan._id}`
  }

  const filtered = scans.filter(
    (s) =>
      !search.trim() ||
      s.originalFilename?.toLowerCase().includes(search.toLowerCase()) ||
      s.patientId?.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.patientId?.patientId?.toLowerCase().includes(search.toLowerCase())
  )

  const totalPages = Math.ceil(total / LIMIT) || 1

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Filters & Search */}
      <div className="card p-4 bg-white border border-warm-300 shadow-card flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter loaded page by filename, patient name, or ID..."
            className="input pl-9 text-sm min-h-[44px]"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s)
                setPage(1)
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${
                status === s
                  ? 'bg-sage-600 text-white shadow-sm'
                  : 'bg-warm-100 text-text-secondary hover:bg-sage-100 hover:text-forest'
              }`}
            >
              {s === 'all' ? 'All' : s}
            </button>
          ))}
          <button
            type="button"
            onClick={() => fetchScans()}
            className="btn-secondary min-h-[38px] px-3"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table / Empty / Error */}
      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        {loading ? (
          <div className="p-14 flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-sage-600" />
            <p className="text-sm text-text-secondary font-medium">Loading radiograph studies...</p>
          </div>
        ) : error ? (
          <div className="p-12 flex flex-col items-center gap-3 text-center">
            <AlertCircle className="w-8 h-8 text-rose-600" />
            <p className="text-sm font-medium text-forest">{error}</p>
            <button type="button" onClick={() => fetchScans()} className="btn-secondary min-h-[44px] text-sm">
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 flex flex-col items-center gap-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-warm-100 flex items-center justify-center text-text-muted">
              <ScanLine className="w-7 h-7" />
            </div>
            <div>
              <p className="font-bold text-forest text-base">
                {search ? 'No matching studies on this page' : 'No radiographs uploaded yet'}
              </p>
              <p className="text-sm text-text-secondary mt-1">
                {search
                  ? 'Clear your search filter or change the status filter.'
                  : 'Authorized patient X-ray studies will appear here once uploaded.'}
              </p>
            </div>
            {isDoctor && (
              <Link to={uploadPath} className="btn-primary min-h-[44px] text-sm px-4">
                <Plus className="w-4 h-4" />
                <span>Upload X-ray</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Study File</th>
                    <th>Patient</th>
                    <th>Upload / AI Status</th>
                    <th>Doctor Review</th>
                    <th>Size</th>
                    <th>Uploaded</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((scan) => {
                    const reviewMeta = REVIEW_BADGE[scan.reviewStatus] || REVIEW_BADGE.unreviewed
                    const inspectRoute = getInspectRoute(scan)
                    return (
                      <tr
                        key={scan._id}
                        onClick={() => navigate(inspectRoute)}
                        className="cursor-pointer"
                      >
                        <td>
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0">
                              <ScanLine className="w-4 h-4" />
                            </div>
                            <span className="font-mono text-xs font-semibold text-forest break-all">
                              {scan.originalFilename}
                            </span>
                          </div>
                        </td>
                        <td>
                          {scan.patientId ? (
                            <div className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-sage-600 flex-shrink-0" />
                              <span className="text-sm font-medium text-forest">{scan.patientId.name}</span>
                              <span className="text-xs text-text-muted font-mono">
                                ({scan.patientId.patientId})
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-text-muted">—</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[scan.status] || 'badge-gray'} text-xs`}>
                            {scan.status}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${reviewMeta.cls} text-xs`}>
                            {reviewMeta.label}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs text-text-secondary">
                            {fmtBytes(scan.fileSize)}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                            <Calendar className="w-3.5 h-3.5 text-text-muted" />
                            <span>{fmtDate(scan.createdAt)}</span>
                          </div>
                        </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={inspectRoute}
                              className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Review scan</span>
                            </Link>
                            {!isAdmin && (
                              <button
                                type="button"
                                onClick={(e) => handleDelete(scan._id, e)}
                                className="min-w-[38px] min-h-[38px] p-1.5 rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete study"
                                aria-label="Delete study"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-warm-200 text-xs">
            <span className="text-text-secondary">
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary min-h-[40px] px-3 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary min-h-[40px] px-3 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
