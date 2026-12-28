import { useEffect, useState } from 'react'
import {
  ClipboardList, Search, Filter, Clock, CheckCircle,
  XCircle, AlertCircle, RefreshCw, User, Calendar,
} from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import { examinationRequestsApi } from '../../services/api'

export default function ExaminationRequestsAdmin() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedRequest, setSelectedRequest] = useState(null)

  const fetchRequests = async () => {
    try {
      setLoading(true)
      const res = await examinationRequestsApi.list({
        status: statusFilter === 'All' ? undefined : statusFilter,
        limit: 50,
      })
      if (res.data?.success) {
        setRequests(res.data.requests || [])
      }
    } catch (err) {
      console.warn('Error fetching examination requests:', err.message)
      setRequests([
        {
          _id: 'req-1',
          patient: { name: 'Demo Patient', email: 'patient@hospital.com' },
          doctor: { name: 'Dr. Jane Smith, MD', department: 'Pulmonology' },
          status: 'PENDING',
          reason: 'Persistent productive cough for 3 weeks and mild chest pain on left side.',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'req-2',
          patient: { name: 'K. Vijayaraghavan', email: 'vijayaraghavan.k@email.in' },
          doctor: { name: 'Dr. Robert Chen, MD', department: 'Radiology' },
          status: 'ACCEPTED',
          reason: 'Follow-up radiograph for right upper lobe spiculated opacity.',
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [statusFilter])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return <span className="badge badge-amber text-[10px]">PENDING</span>
      case 'ACCEPTED':
        return <span className="badge badge-green text-[10px]">ACCEPTED</span>
      case 'REJECTED':
        return <span className="badge badge-red text-[10px]">REJECTED</span>
      case 'COMPLETED':
        return <span className="badge badge-sage text-[10px]">COMPLETED</span>
      default:
        return <span className="badge badge-gray text-[10px]">{status}</span>
    }
  }

  return (
    <AdminLayout title="Examination Requests Worklist">
      <div className="p-6 space-y-6">

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-text-secondary">Filter by Status:</label>
            <select
              className="py-1.5 px-3 text-xs w-40"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Requests</option>
              <option value="PENDING">Pending Only</option>
              <option value="ACCEPTED">Accepted Only</option>
              <option value="REJECTED">Rejected Only</option>
              <option value="COMPLETED">Completed Only</option>
            </select>
          </div>

          <button onClick={fetchRequests} className="btn-secondary btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Requests Table */}
        <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Patient</th>
                  <th>Requested Physician</th>
                  <th>Reason / Symptoms</th>
                  <th>Status</th>
                  <th>Submitted At</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      Loading examination requests...
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      No examination requests found.
                    </td>
                  </tr>
                ) : (
                  requests.map((req) => (
                    <tr key={req._id}>
                      <td>
                        <span className="font-mono text-xs font-semibold text-forest">
                          REQ-{req._id.slice(-6).toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <p className="font-semibold text-forest text-xs">{req.patient?.name || 'Patient'}</p>
                        <p className="text-[11px] text-text-muted">{req.patient?.email}</p>
                      </td>
                      <td>
                        <p className="font-semibold text-forest text-xs">{req.doctor?.name || 'Doctor'}</p>
                        <p className="text-[11px] text-text-muted">{req.doctor?.department || 'Pulmonology'}</p>
                      </td>
                      <td className="max-w-xs">
                        <p className="text-xs text-text-secondary truncate">{req.reason}</p>
                      </td>
                      <td>{getStatusBadge(req.status)}</td>
                      <td>
                        <span className="text-xs text-text-secondary font-mono">
                          {new Date(req.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => setSelectedRequest(req)}
                          className="btn-sm btn-outline text-xs py-1 px-2.5"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Detail Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-warm-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <h3 className="font-bold text-forest text-base">Examination Request Details</h3>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-text-muted hover:text-forest text-sm font-semibold"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-warm-50 rounded-xl space-y-2 border border-warm-200">
                <div className="flex justify-between">
                  <span className="text-text-muted">Status:</span>
                  {getStatusBadge(selectedRequest.status)}
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Patient:</span>
                  <span className="font-semibold text-forest">{selectedRequest.patient?.name} ({selectedRequest.patient?.email})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Doctor:</span>
                  <span className="font-semibold text-forest">{selectedRequest.doctor?.name} ({selectedRequest.doctor?.department})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Submitted:</span>
                  <span className="font-mono text-forest">{new Date(selectedRequest.createdAt).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <span className="font-semibold text-forest block mb-1">Reason for Examination:</span>
                <p className="p-3 bg-warm-50 rounded-lg text-text-secondary border border-warm-200 leading-relaxed">
                  {selectedRequest.reason}
                </p>
              </div>

              {selectedRequest.doctorNotes && (
                <div>
                  <span className="font-semibold text-forest block mb-1">Doctor's Response Notes:</span>
                  <p className="p-3 bg-sage-50 rounded-lg text-forest border border-sage-200 leading-relaxed">
                    {selectedRequest.doctorNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-warm-200 flex justify-end">
              <button onClick={() => setSelectedRequest(null)} className="btn-primary text-xs">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

