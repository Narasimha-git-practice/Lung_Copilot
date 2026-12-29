import { useState, useEffect, useCallback } from 'react'
import {
  Search, Stethoscope, Send, Check, AlertCircle, RefreshCw,
} from 'lucide-react'
import { authApi, examinationRequestsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function FindDoctors() {
  usePageHeader('Find a Doctor', '/patient/home')

  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const fetchDoctors = useCallback(async (signal) => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await authApi.listDoctors({ search, department }, { signal })
      if (signal?.aborted) return
      setDoctors(res.data?.doctors || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setDoctors([])
      setLoadError(err.response?.data?.message || 'Unable to load available physicians.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [search, department])

  useEffect(() => {
    const controller = new AbortController()
    const t = setTimeout(() => fetchDoctors(controller.signal), 250)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [fetchDoctors])

  const handleSendRequest = async (e) => {
    e.preventDefault()
    if (!selectedDoctor || submitting) return
    if (reason.trim().length < 10) {
      setFeedback({ type: 'error', text: 'Please enter at least 10 characters describing your symptoms or reason.' })
      return
    }

    setSubmitting(true)
    setFeedback(null)

    try {
      const res = await examinationRequestsApi.create({
        doctorId: selectedDoctor._id,
        reason: reason.trim(),
      })
      if (res.data?.success) {
        setFeedback({
          type: 'success',
          text: `Examination request sent to Dr. ${selectedDoctor.name}.`,
        })
        setSelectedDoctor(null)
        setReason('')
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to send examination request.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const closeModal = useCallback(() => {
    setSelectedDoctor(null)
  }, [])

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl animate-fade-in">
      {/* Search & Department Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search by physician name or specialization..."
            className="input pl-9 text-sm min-h-[44px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="input min-h-[44px] text-sm sm:w-52"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          aria-label="Filter by department"
        >
          <option value="">All Departments</option>
          <option value="Pulmonology">Pulmonology</option>
          <option value="Cardiothoracic">Cardiothoracic Medicine</option>
        </select>

        <button type="button" onClick={() => fetchDoctors()} className="btn-secondary min-h-[44px] text-sm px-3.5">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-pale-green border border-sage-200 text-forest'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {loadError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button type="button" onClick={() => fetchDoctors()} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Doctor Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-text-muted text-sm">
            Loading available physicians...
          </div>
        ) : doctors.length === 0 ? (
          <div className="col-span-full card p-8 text-center text-text-secondary text-sm bg-white border border-warm-300">
            No active doctors matched your search criteria.
          </div>
        ) : (
          doctors.map((doc) => (
            <div
              key={doc._id}
              className="card p-5 bg-white border border-warm-300 shadow-card flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-sage-100 flex items-center justify-center font-bold text-forest text-base flex-shrink-0">
                    {doc.name?.[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-forest text-sm truncate">{doc.name}</h3>
                    <p className="text-xs text-sage-700 font-medium">{doc.department || 'Pulmonology'}</p>
                  </div>
                </div>

                <div className="p-3 bg-warm-50 rounded-xl text-xs space-y-1 border border-warm-200">
                  <p className="text-text-secondary">
                    <span className="font-semibold text-forest">Specialization:</span>{' '}
                    {doc.specialization || 'Pulmonary Medicine'}
                  </p>
                  {doc.licenseNumber && (
                    <p className="text-text-secondary">
                      <span className="font-semibold text-forest">License:</span>{' '}
                      <span className="font-mono">{doc.licenseNumber}</span>
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDoctor(doc)
                  setFeedback(null)
                }}
                className="btn-primary min-h-[44px] w-full justify-center text-xs font-semibold"
              >
                <Stethoscope className="w-4 h-4" />
                <span>Request Examination</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Request Modal */}
      <AccessibleModal
        isOpen={Boolean(selectedDoctor)}
        onClose={closeModal}
        title="Send Examination Request"
        subtitle={
          selectedDoctor
            ? `To ${selectedDoctor.name} (${selectedDoctor.department || 'Pulmonology'})`
            : ''
        }
        footer={
          <>
            <button type="button" onClick={closeModal} className="btn-secondary min-h-[44px] text-sm">
              Cancel
            </button>
            <button
              type="submit"
              form="patient-request-form"
              disabled={submitting || reason.trim().length < 10}
              className="btn-primary min-h-[44px] text-sm"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send Request'}</span>
            </button>
          </>
        }
      >
        <form id="patient-request-form" onSubmit={handleSendRequest} className="space-y-4">
          {feedback?.type === 'error' && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
              {feedback.text}
            </div>
          )}
          <div>
            <label htmlFor="patient-request-reason" className="input-label">
              Symptoms / Reason for Examination * (min 10 characters)
            </label>
            <textarea
              id="patient-request-reason"
              rows={4}
              required
              minLength={10}
              placeholder="Describe your symptoms or reason for chest X-ray consultation..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </form>
      </AccessibleModal>
    </div>
  )
}
