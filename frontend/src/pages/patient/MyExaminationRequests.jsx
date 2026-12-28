import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Clock, CheckCircle, XCircle,
  RefreshCw, Stethoscope, ArrowRight, FileText,
} from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { examinationRequestsApi } from '../../services/api'

export default function MyExaminationRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchRequests = async () => {
    try {
      setLoading(true)
      const res = await examinationRequestsApi.list({ limit: 50 })
      if (res.data?.success) {
        setRequests(res.data.requests || [])
      }
    } catch (err) {
      console.warn('Error fetching examination requests:', err.message)
      setRequests([
        {
          _id: 'req-1',
          doctor: { name: 'Dr. Jane Smith, MD', department: 'Pulmonology', specialization: 'Pulmonary Medicine' },
          status: 'PENDING',
          reason: 'Severe shortness of breath when lying flat, persistent cough for 4 weeks.',
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return <span className="badge badge-amber text-xs">PENDING REVIEW</span>
      case 'ACCEPTED':
        return <span className="badge badge-green text-xs">ACCEPTED</span>
      case 'REJECTED':
        return <span className="badge badge-red text-xs">DECLINED</span>
      case 'COMPLETED':
        return <span className="badge badge-sage text-xs">COMPLETED</span>
      default:
        return <span className="badge badge-gray text-xs">{status}</span>
    }
  }

  return (
    <PatientLayout title="My Examination Requests">
      <div className="p-6 space-y-6 max-w-4xl">

        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-forest">Examination Requests History</h2>
            <p className="text-xs text-text-secondary">
              Track the status of your requests to physicians (Pending → Accepted / Declined → Completed)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={fetchRequests} className="btn-secondary btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link to="/patient/find-doctors" className="btn-primary btn-sm">
              <span>New Request</span>
            </Link>
          </div>
        </div>

        {/* Workflow indicator card */}
        <div className="p-4 rounded-xl bg-warm-100 border border-warm-300 text-xs text-forest space-y-2">
          <p className="font-bold">How Examination Requests Work:</p>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
            <span className="font-medium text-forest">1. Submit Request</span>
            <span>→</span>
            <span className="font-medium text-forest">2. Doctor Reviews & Accepts</span>
            <span>→</span>
            <span className="font-medium text-forest">3. Upload Chest X-Ray</span>
            <span>→</span>
            <span className="font-medium text-forest">4. Doctor Finalizes Report</span>
          </div>
        </div>

        {/* Requests List */}
        <div className="space-y-3">
          {loading ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              Loading your requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="card p-8 text-center text-text-muted text-xs bg-white border border-warm-300 space-y-3">
              <p>You haven't submitted any examination requests yet.</p>
              <Link to="/patient/find-doctors" className="btn-primary btn-sm inline-flex">
                Find a Doctor
              </Link>
            </div>
          ) : (
            requests.map((req) => (
              <div
                key={req._id}
                className="card p-5 bg-white border border-warm-300 shadow-card space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 font-bold text-sm">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-forest text-sm">{req.doctor?.name || 'Doctor'}</h3>
                      <p className="text-xs text-text-secondary">
                        {req.doctor?.department || 'Pulmonology'} · {req.doctor?.specialization}
                      </p>
                    </div>
                  </div>
                  {getStatusBadge(req.status)}
                </div>

                <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 text-xs">
                  <span className="font-semibold text-forest block mb-1">Your Stated Symptoms / Reason:</span>
                  <p className="text-text-secondary leading-relaxed">{req.reason}</p>
                </div>

                {req.doctorNotes && (
                  <div className="p-3 bg-sage-50 rounded-xl border border-sage-200 text-xs">
                    <span className="font-semibold text-forest block mb-1">Doctor's Clinical Note:</span>
                    <p className="text-forest leading-relaxed">{req.doctorNotes}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-warm-200 text-xs">
                  <span className="text-text-muted text-[11px]">
                    Submitted on {new Date(req.createdAt).toLocaleDateString()}
                  </span>

                  {req.status === 'ACCEPTED' && (
                    <Link
                      to="/patient/upload-xray"
                      className="btn-sm btn-primary text-xs py-1 px-3"
                    >
                      <span>Upload X-Ray for Doctor</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}

                  {req.status === 'COMPLETED' && (
                    <Link
                      to="/patient/my-results"
                      className="btn-sm btn-outline text-xs py-1 px-3"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>View Results</span>
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </PatientLayout>
  )
}

