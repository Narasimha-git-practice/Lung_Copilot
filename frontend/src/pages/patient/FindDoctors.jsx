import { useState, useEffect } from 'react'
import {
  Search, Stethoscope, Mail, Phone, Calendar,
  CheckCircle, AlertCircle, Send, X,
} from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { authApi, examinationRequestsApi } from '../../services/api'

export default function FindDoctors() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const fetchDoctors = async () => {
    try {
      setLoading(true)
      const res = await authApi.listDoctors({ search, department })
      if (res.data?.success) {
        setDoctors(res.data.doctors || [])
      }
    } catch (err) {
      console.warn('Error fetching doctors:', err.message)
      setDoctors([
        {
          _id: 'doc-1',
          name: 'Dr. Jane Smith, MD',
          email: 'doctor@hospital.com',
          department: 'Pulmonology',
          specialization: 'Pulmonary Medicine & Critical Care',
          licenseNumber: 'MD-84729',
        },
        {
          _id: 'doc-2',
          name: 'Dr. Sarah Williams, MD',
          email: 'sarah.williams@hospital.com',
          department: 'Cardiothoracic Medicine',
          specialization: 'Thoracic Oncology & Chest Diseases',
          licenseNumber: 'MD-91244',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDoctors()
  }, [search, department])

  const handleSendRequest = async (e) => {
    e.preventDefault()
    if (!selectedDoctor || !reason.trim()) return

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
          text: `Your examination request has been sent to ${selectedDoctor.name}. You can track it under 'My Examination Requests'.`,
        })
        setSelectedDoctor(null)
        setReason('')
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit examination request. You may already have a pending request with this doctor.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PatientLayout title="Find Doctors & Request Examination">
      <div className="p-6 space-y-6">

        {/* Intro */}
        <div className="p-5 rounded-2xl bg-white border border-warm-300 shadow-card">
          <h2 className="text-base font-bold text-forest">Connect with Pulmonary & Radiology Specialists</h2>
          <p className="text-xs text-text-secondary mt-1">
            Browse verified hospital doctors, review their clinical specializations, and request an examination or radiograph review.
          </p>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-xl text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-pale-green border border-sage-200 text-forest'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[280px]">
            <Search className="w-4 h-4 absolute left-3 top-3 text-text-muted" />
            <input
              type="text"
              placeholder="Search by doctor name or specialization..."
              className="pl-9 pr-4 py-2 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="py-2 text-xs w-44"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="">All Departments</option>
            <option value="Pulmonology">Pulmonology</option>
            <option value="Cardiothoracic">Cardiothoracic Medicine</option>
          </select>
        </div>

        {/* Doctor Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              Loading available doctors...
            </div>
          ) : doctors.length === 0 ? (
            <div className="col-span-full card p-8 text-center text-text-muted text-xs bg-white border border-warm-300">
              No doctors found matching your search.
            </div>
          ) : (
            doctors.map((doctor) => (
              <div
                key={doctor._id}
                className="card p-5 bg-white border border-warm-300 shadow-card flex flex-col justify-between space-y-4 hover:border-sage-300 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 font-bold text-base flex-shrink-0">
                      <Stethoscope className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-forest text-sm">{doctor.name}</h3>
                      <p className="text-xs text-text-secondary mt-0.5">{doctor.department || 'Pulmonology'}</p>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-text-secondary pt-2 border-t border-warm-200">
                    <p className="font-medium text-forest">{doctor.specialization || 'Pulmonary Specialist'}</p>
                    <p className="text-[11px] text-text-muted">License: {doctor.licenseNumber || 'Active Medical License'}</p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedDoctor(doctor)}
                  className="w-full btn-primary btn-sm text-xs justify-center py-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Request Examination</span>
                </button>
              </div>
            ))
          )}
        </div>

      </div>

      {/* Examination Request Modal */}
      {selectedDoctor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-warm-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <div>
                <h3 className="font-bold text-forest text-base">Send Examination Request</h3>
                <p className="text-xs text-text-muted">To: {selectedDoctor.name}</p>
              </div>
              <button onClick={() => setSelectedDoctor(null)} className="text-text-muted hover:text-forest">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendRequest} className="space-y-3">
              <div>
                <label className="input-label">Reason for Request / Current Symptoms *</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  placeholder="Describe your symptoms, how long you've had them, any prior tests, or why you are seeking a chest X-ray examination..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <span className="text-[10px] text-text-muted">Minimum 10 characters</span>
              </div>

              <div className="p-3 bg-warm-50 rounded-xl text-xs text-text-secondary border border-warm-200 leading-relaxed">
                ℹ️ The doctor will review your request and accept or decline. Once accepted, they will be assigned to review your chest X-rays.
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-warm-200">
                <button
                  type="button"
                  onClick={() => setSelectedDoctor(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || reason.trim().length < 10}
                  className="btn-primary text-xs font-semibold py-2 px-4"
                >
                  {submitting ? 'Submitting...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PatientLayout>
  )
}

