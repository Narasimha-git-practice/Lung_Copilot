import { useEffect, useState } from 'react'
import {
  ClipboardList, Check, X, Clock, AlertCircle,
  RefreshCw, MessageSquare, User, Calendar, FileText,
} from 'lucide-react'
import DoctorLayout from '../../layouts/DoctorLayout'
import { examinationRequestsApi } from '../../services/api'

export default function PatientRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('ALL')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [actionType, setActionType] = useState(null) // 'accept' | 'reject'
  const [doctorNotes, setDoctorNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const fetchRequests = async () => {
    try {
      setLoading(true)
      const res = await examinationRequestsApi.list({
        status: filter === 'ALL' ? undefined : filter,
        limit: 50,
      })
      if (res.data?.success) {
        setRequests(res.data.requests || [])
      }
    } catch (err) {
      console.warn('Error fetching requests:', err.message)
      setRequests([
        {
          _id: 'req-1',
          patient: { name: 'Demo Patient', email: 'patient@hospital.com', phone: '+1 (555) 000-0001' },
          status: 'PENDING',
          reason: 'Severe shortness of breath when lying flat, persistent cough for 4 weeks. Requesting pulmonary consultation and chest X-ray.',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'req-2',
          patient: { name: 'Sarah Chen', email: 's.chen@example.com', phone: '+1 (555) 567-8901' },
          status: 'ACCEPTED',
          reason: 'Post-viral follow-up scan requested for persistent right basilar crackles.',
          doctorNotes: 'Accepted. Please schedule PA chest radiograph at imaging center.',
          respondedAt: new Date(Date.now() - 3600000).toISOString(),
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [filter])

  const handleRespond = async () => {
    if (!selectedRequest || !actionType) return
    setSubmitting(true)
    setFeedback(null)

    try {
      const res = await examinationRequestsApi.respond(selectedRequest._id, {
        action: actionType,
        doctorNotes,
      })

      if (res.data?.success) {
        setFeedback({
          type: 'success',
          text: `Request successfully ${actionType === 'accept' ? 'accepted' : 'rejected'}.`,
        })
        setSelectedRequest(null)
        setActionType(null)
        setDoctorNotes('')
        fetchRequests()
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to respond to request.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleMarkComplete = async (requestId) => {
    try {
      const res = await examinationRequestsApi.complete(requestId)
      if (res.data?.success) {
        setFeedback({ type: 'success', text: 'Examination marked as completed.' })
        fetchRequests()
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to mark examination complete.',
      })
    }
  }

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
    <DoctorLayout title="Patient Examination Requests">
      <div className="p-6 space-y-6">

        {/* Top filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {['ALL', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`btn-sm text-xs ${filter === st ? 'btn-primary' : 'btn-secondary'}`}
              >
                {st === 'ALL' ? 'All Requests' : st}
              </button>
            ))}
          </div>

          <button onClick={fetchRequests} className="btn-secondary btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-pale-green border border-sage-200 text-forest'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Request Cards / Worklist */}
        <div className="space-y-3">
          {loading ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              Loading patient examination requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              No examination requests found in this view.
            </div>
          ) : (
            requests.map((req) => (
              <div
                key={req._id}
                className="card p-5 bg-white border border-warm-300 shadow-card space-y-3 hover:border-sage-300 transition-all"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-sage-100 flex items-center justify-center font-bold text-forest text-sm">
                      {req.patient?.name?.[0]?.toUpperCase() || 'P'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-forest text-sm">{req.patient?.name || 'Patient'}</p>
                        <span className="text-text-muted text-xs">({req.patient?.email})</span>
                      </div>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        Submitted: {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {getStatusBadge(req.status)}
                </div>

                <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-xs">
                  <span className="font-semibold text-forest block mb-1">Reason for Request:</span>
                  <p className="text-text-secondary leading-relaxed">{req.reason}</p>
                </div>

                {req.doctorNotes && (
                  <div className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-xs">
                    <span className="font-semibold text-forest block mb-1">Your Clinical Response:</span>
                    <p className="text-text-secondary leading-relaxed">{req.doctorNotes}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-warm-200 text-xs">
                  <span className="text-text-muted text-[11px]">
                    ID: <span className="font-mono">REQ-{req._id.slice(-6).toUpperCase()}</span>
                  </span>

                  <div className="flex items-center gap-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => {
                            setSelectedRequest(req)
                            setActionType('accept')
                          }}
                          className="btn-sm btn-primary text-xs py-1 px-3"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept Request</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedRequest(req)
                            setActionType('reject')
                          }}
                          className="btn-sm btn-outline text-xs py-1 px-3"
                          style={{ color: 'var(--color-error)', borderColor: '#FECACA' }}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {req.status === 'ACCEPTED' && (
                      <button
                        onClick={() => handleMarkComplete(req._id)}
                        className="btn-sm btn-primary text-xs py-1 px-3"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Mark Examination Complete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

      </div>

      {/* Response Confirmation Modal */}
      {selectedRequest && actionType && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-warm-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <h3 className="font-bold text-forest text-base">
                {actionType === 'accept' ? 'Accept Examination Request' : 'Reject Examination Request'}
              </h3>
              <button
                onClick={() => {
                  setSelectedRequest(null)
                  setActionType(null)
                }}
                className="text-text-muted hover:text-forest"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-text-secondary">
              {actionType === 'accept'
                ? `Accepting this request will assign patient ${selectedRequest.patient?.name} to your care and notify them to proceed with chest imaging.`
                : `Rejecting this request will decline the consultation. Please provide a reason to inform the patient.`}
            </p>

            <div>
              <label className="input-label">Physician Notes / Instructions (Optional)</label>
              <textarea
                rows={3}
                placeholder={
                  actionType === 'accept'
                    ? 'e.g. Accepted. Please report to the radiology suite for standard PA radiograph.'
                    : 'e.g. Unable to accept new outpatients this week. Please consult triage.'
                }
                value={doctorNotes}
                onChange={(e) => setDoctorNotes(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-warm-200">
              <button
                onClick={() => {
                  setSelectedRequest(null)
                  setActionType(null)
                }}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleRespond}
                disabled={submitting}
                className={`btn-sm text-xs font-semibold py-1.5 px-4 ${
                  actionType === 'accept' ? 'btn-primary' : 'btn-danger'
                }`}
              >
                {submitting
                  ? 'Saving...'
                  : actionType === 'accept'
                  ? 'Confirm Acceptance'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DoctorLayout>
  )
}

