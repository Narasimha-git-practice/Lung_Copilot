import { useEffect, useState, useCallback } from 'react'
import { RefreshCw, AlertCircle } from 'lucide-react'
import { examinationRequestsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function ExaminationRequestsAdmin() {
  usePageHeader('Examination Requests (Read-Only)', '/admin/dashboard')

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedRequest, setSelectedRequest] = useState(null)

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await examinationRequestsApi.list({
        status: statusFilter === 'All' ? undefined : statusFilter,
        limit: 50,
      })
      if (res.data?.success) {
        setRequests(res.data.requests || [])
      }
    } catch (err) {
      setRequests([])
      setError(err.response?.data?.message || 'Unable to load examination requests.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return <span className="badge badge-amber text-xs">PENDING</span>
      case 'ACCEPTED':
        return <span className="badge badge-green text-xs">ACCEPTED</span>
      case 'REJECTED':
        return <span className="badge badge-red text-xs">REJECTED</span>
      case 'COMPLETED':
        return <span className="badge badge-sage text-xs">COMPLETED</span>
      default:
        return <span className="badge badge-gray text-xs">{status}</span>
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label htmlFor="admin-req-status" className="text-sm font-semibold text-text-secondary">Status:</label>
          <select
            id="admin-req-status"
            className="input min-h-[44px] text-sm w-44"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Requests</option>
            <option value="PENDING">Pending</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="REJECTED">Rejected</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <button type="button" onClick={fetchRequests} className="btn-secondary min-h-[44px] text-sm px-3.5">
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
          <button type="button" onClick={fetchRequests} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Submitted</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-text-muted text-sm">
                    Loading requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-text-muted text-sm">
                    No examination requests found.
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr key={req._id}>
                    <td className="font-mono text-xs font-semibold text-forest">
                      REQ-{req._id.slice(-6).toUpperCase()}
                    </td>
                    <td>
                      <p className="font-semibold text-forest text-sm">{req.patient?.name || 'Patient'}</p>
                      <p className="text-xs text-text-muted">{req.patient?.email}</p>
                    </td>
                    <td>
                      <p className="font-semibold text-forest text-sm">{req.doctor?.name || 'Doctor'}</p>
                      <p className="text-xs text-text-muted">{req.doctor?.department || 'Pulmonology'}</p>
                    </td>
                    <td className="max-w-xs">
                      <p className="text-sm text-text-secondary truncate">{req.reason}</p>
                    </td>
                    <td>{getStatusBadge(req.status)}</td>
                    <td className="text-xs font-mono text-text-secondary">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRequest(req)}
                        className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AccessibleModal
        isOpen={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title="Examination Request Details"
        subtitle={selectedRequest ? `REQ-${selectedRequest._id.slice(-6).toUpperCase()}` : ''}
        footer={
          <button type="button" onClick={() => setSelectedRequest(null)} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {selectedRequest && (
          <div className="space-y-3 text-sm">
            <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 space-y-1 text-xs">
              <p><span className="text-text-muted">Patient:</span> <strong>{selectedRequest.patient?.name}</strong></p>
              <p><span className="text-text-muted">Doctor:</span> <strong>{selectedRequest.doctor?.name}</strong></p>
              <p><span className="text-text-muted">Status:</span> <strong>{selectedRequest.status}</strong></p>
            </div>
            <div>
              <p className="text-xs font-bold text-forest mb-1">Reason</p>
              <p className="text-sm text-text-secondary bg-warm-50 p-3 rounded-xl border border-warm-200">
                {selectedRequest.reason}
              </p>
            </div>
            {selectedRequest.doctorNotes && (
              <div>
                <p className="text-xs font-bold text-forest mb-1">Physician Note</p>
                <p className="text-sm text-forest bg-sage-50 p-3 rounded-xl border border-sage-200">
                  {selectedRequest.doctorNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
