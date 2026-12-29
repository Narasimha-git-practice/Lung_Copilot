import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Check, X, AlertCircle, RefreshCw, FolderOpen, Eye,
} from 'lucide-react'
import { examinationRequestsApi, getApiErrorMessage } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function PatientRequests() {
  usePageHeader('Examination Requests')

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [actionType, setActionType] = useState(null) // 'accept' | 'reject'
  const [doctorNotes, setDoctorNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [modalError, setModalError] = useState('')

  const closeResponseModal = useCallback(() => {
    setSelectedRequest(null)
    setActionType(null)
    setModalError('')
  }, [])

  const fetchRequests = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const res = await examinationRequestsApi.list(
        {
          status: filter === 'ALL' ? undefined : filter,
          limit: 50,
        },
        { signal }
      )
      if (signal?.aborted) return
      setRequests(res.data?.requests || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setRequests([])
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Failed to load examination requests.'
      )
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    const controller = new AbortController()
    fetchRequests(controller.signal)
    return () => controller.abort()
  }, [fetchRequests])

  const handleRespond = async () => {
    if (!selectedRequest || !actionType || submitting) return
    setSubmitting(true)
    setFeedback(null)
    setModalError('')

    try {
      const res = await examinationRequestsApi.respond(selectedRequest._id, {
        action: actionType,
        doctorNotes,
      })

      if (res.data?.success) {
        setFeedback({
          type: 'success',
          text: `Request ${actionType === 'accept' ? 'accepted' : 'rejected'} successfully.`,
        })
        setSelectedRequest(null)
        setActionType(null)
        setDoctorNotes('')
        setModalError('')
        fetchRequests()
        window.dispatchEvent(new Event('notifications:updated'))
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to respond to request.')
      setModalError(msg)
      setFeedback({
        type: 'error',
        text: msg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleMarkComplete = async (requestId) => {
    setFeedback(null)
    try {
      const res = await examinationRequestsApi.complete(requestId)
      if (res.data?.success) {
        setFeedback({ type: 'success', text: 'Examination marked as completed.' })
        fetchRequests()
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Failed to mark examination complete.'),
      })
    }
  }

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
      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`min-h-[40px] btn-sm text-xs ${filter === st ? 'btn-primary' : 'btn-secondary'}`}
            >
              {st === 'ALL' ? 'All Requests' : st}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => fetchRequests()} className="btn-secondary min-h-[40px] btn-sm">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-pale-green border border-sage-200 text-forest'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => fetchRequests()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Request Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="card p-8 text-center text-text-muted text-sm bg-white border border-warm-300">
            Loading examination requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="card p-8 text-center text-text-muted text-sm bg-white border border-warm-300">
            No examination requests found for this filter.
          </div>
        ) : (
          requests.map((req) => {
            const patientProfileId = req.patientProfile?._id || req.patientProfile
            const linkedScanId = req.scanId?._id || req.scanId
            return (
              <div
                key={req._id}
                className="card p-5 bg-white border border-warm-300 shadow-card space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-forest text-base">
                        {req.patientProfile?.name || req.patient?.name || 'Patient'}
                      </p>
                      {req.patientProfile?.patientId && (
                        <span className="badge badge-sage font-mono text-xs">
                          {req.patientProfile.patientId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {req.patient?.email} · Submitted {new Date(req.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {getStatusBadge(req.status)}
                </div>

                <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-sm">
                  <span className="font-semibold text-forest block text-xs mb-1">Consultation Reason:</span>
                  <p className="text-text-secondary leading-relaxed">{req.reason}</p>
                </div>

                {req.doctorNotes && (
                  <div className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-sm">
                    <span className="font-semibold text-forest block text-xs mb-1">Doctor Response:</span>
                    <p className="text-forest leading-relaxed">{req.doctorNotes}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-warm-200">
                  <span className="text-text-muted text-xs font-mono">
                    REQ-{req._id.slice(-6).toUpperCase()}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRequest(req)
                            setActionType('accept')
                            setDoctorNotes('')
                            setModalError('')
                          }}
                          className="btn-primary min-h-[40px] text-xs px-3.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRequest(req)
                            setActionType('reject')
                            setDoctorNotes('')
                            setModalError('')
                          }}
                          className="btn-outline min-h-[40px] text-xs px-3.5"
                          style={{ color: 'var(--color-error)', borderColor: '#FECACA' }}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {(req.status === 'ACCEPTED' || req.status === 'COMPLETED') && patientProfileId && (
                      <Link
                        to={`/doctor/patients/${patientProfileId}`}
                        className="btn-secondary min-h-[40px] text-xs px-3.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Open chart</span>
                      </Link>
                    )}

                    {(req.status === 'ACCEPTED' || req.status === 'COMPLETED') &&
                      patientProfileId &&
                      linkedScanId && (
                        <Link
                          to={`/doctor/patients/${patientProfileId}/scans/${linkedScanId}`}
                          className="btn-outline min-h-[40px] text-xs px-3.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Review scan</span>
                        </Link>
                      )}

                    {req.status === 'ACCEPTED' && (
                      <button
                        type="button"
                        onClick={() => handleMarkComplete(req._id)}
                        className="btn-primary min-h-[40px] text-xs px-3.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Mark Complete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Response Modal */}
      <AccessibleModal
        isOpen={Boolean(selectedRequest)}
        onClose={closeResponseModal}
        title={actionType === 'accept' ? 'Accept Examination Request' : 'Reject Examination Request'}
        subtitle={`Patient: ${selectedRequest?.patientProfile?.name || selectedRequest?.patient?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={closeResponseModal}
              className="btn-secondary min-h-[44px] text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleRespond}
              className={`${actionType === 'reject' ? 'btn-danger' : 'btn-primary'} min-h-[44px] text-sm`}
            >
              {submitting
                ? 'Saving...'
                : actionType === 'accept'
                  ? 'Confirm Accept'
                  : 'Confirm Reject'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {modalError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 text-xs">
            <p className="font-semibold text-forest mb-1">Submitted Reason</p>
            <p className="text-text-secondary">{selectedRequest?.reason}</p>
          </div>
          <div>
            <label htmlFor="doctor-response-notes" className="input-label">
              Clinical Note / Instructions (Optional)
            </label>
            <textarea
              id="doctor-response-notes"
              rows={3}
              placeholder={
                actionType === 'accept'
                  ? 'e.g. Please upload your chest X-ray for review.'
                  : 'Optional explanation for declining this request.'
              }
              value={doctorNotes}
              onChange={(e) => setDoctorNotes(e.target.value)}
            />
          </div>
        </div>
      </AccessibleModal>
    </div>
  )
}
