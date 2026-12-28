import { useEffect, useState } from 'react'
import {
  Users, Search, Eye, Plus, RefreshCw,
  Phone, Mail, FileText, AlertCircle, Check, X,
} from 'lucide-react'
import DoctorLayout from '../../layouts/DoctorLayout'
import { patientsApi } from '../../services/api'

export default function MyPatients() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    phone: '',
    email: '',
    status: 'Outpatient',
    smokingStatus: 'Never',
    symptoms: '',
    medicalHistory: '',
    notes: '',
  })
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const fetchPatients = async () => {
    try {
      setLoading(true)
      const res = await patientsApi.list({ search, limit: 50 })
      if (res.data?.success) {
        setPatients(res.data.patients || [])
      }
    } catch (err) {
      console.warn('Error fetching patients:', err.message)
      setPatients([
        {
          _id: '1',
          patientId: 'PAT-001',
          name: 'K. Vijayaraghavan',
          age: 54,
          gender: 'Male',
          status: 'Admitted',
          scanCount: 1,
          contact: { phone: '+91 98401 23456', email: 'vijayaraghavan.k@email.in' },
          symptoms: ['Chronic cough', 'Mild hemoptysis'],
          medicalHistory: ['Hypertension', 'Former smoker'],
        },
        {
          _id: '2',
          patientId: 'PAT-002',
          name: 'Lakshmi Narayanan',
          age: 42,
          gender: 'Female',
          status: 'Outpatient',
          scanCount: 1,
          contact: { phone: '+91 94432 87654', email: 'lakshmi.narayanan@email.in' },
          symptoms: ['Pleuritic chest pain'],
          medicalHistory: ['Bronchial asthma'],
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPatients()
  }, [search])

  const handleCreatePatient = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    try {
      const payload = {
        name: form.name.trim(),
        age: Number(form.age),
        gender: form.gender,
        contact: { phone: form.phone, email: form.email },
        status: form.status,
        smokingStatus: form.smokingStatus,
        symptoms: form.symptoms.split(',').map((s) => s.trim()).filter(Boolean),
        medicalHistory: form.medicalHistory.split(',').map((s) => s.trim()).filter(Boolean),
        notes: form.notes,
      }

      const res = await patientsApi.create(payload)
      if (res.data?.success) {
        setSuccess('Patient record created successfully!')
        setShowAddModal(false)
        fetchPatients()
        setForm({
          name: '',
          age: '',
          gender: 'Male',
          phone: '',
          email: '',
          status: 'Outpatient',
          smokingStatus: 'Never',
          symptoms: '',
          medicalHistory: '',
          notes: '',
        })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create patient record.')
    }
  }

  return (
    <DoctorLayout title="My Patients Registry">
      <div className="p-6 space-y-6">

        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[280px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-3 text-text-muted" />
            <input
              type="text"
              placeholder="Search by name, ID, symptoms..."
              className="pl-9 pr-4 py-2 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <button onClick={fetchPatients} className="btn-secondary btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button onClick={() => setShowAddModal(true)} className="btn-primary text-xs font-semibold py-2 px-3.5">
              <Plus className="w-4 h-4" />
              <span>Register Patient</span>
            </button>
          </div>
        </div>

        {success && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-sage-600" />
            <span>{success}</span>
          </div>
        )}

        {/* Patients Table */}
        <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient Details</th>
                  <th>Age / Gender</th>
                  <th>Contact</th>
                  <th>Clinical Status</th>
                  <th>Reported Symptoms</th>
                  <th>Scans</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      Loading patient records...
                    </td>
                  </tr>
                ) : patients.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      No patients found. Click "Register Patient" to add one.
                    </td>
                  </tr>
                ) : (
                  patients.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-100 flex items-center justify-center text-forest font-bold text-xs">
                            {p.name?.[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-forest text-xs">{p.name}</p>
                            <span className="font-mono text-[11px] text-text-muted">{p.patientId}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="text-xs text-forest">{p.age} yrs</span>
                        <span className="text-text-secondary text-xs"> · {p.gender}</span>
                      </td>
                      <td>
                        <p className="text-xs text-forest">{p.contact?.phone || '—'}</p>
                        <p className="text-[11px] text-text-muted">{p.contact?.email || '—'}</p>
                      </td>
                      <td>
                        <span
                          className={`badge text-[10px] ${
                            p.status === 'Critical'
                              ? 'badge-red'
                              : p.status === 'Admitted'
                              ? 'badge-amber'
                              : p.status === 'Discharged'
                              ? 'badge-gray'
                              : 'badge-green'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="max-w-xs">
                        <p className="text-xs text-text-secondary truncate">
                          {p.symptoms?.join(', ') || 'None recorded'}
                        </p>
                      </td>
                      <td>
                        <span className="font-mono text-xs font-bold text-forest">{p.scanCount || 0}</span>
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => setSelectedPatient(p)}
                          className="btn-sm btn-outline text-xs py-1 px-2.5"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View Details</span>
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

      {/* Patient Detail Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-warm-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <div>
                <h3 className="font-bold text-forest text-base">{selectedPatient.name}</h3>
                <p className="text-xs text-text-muted font-mono">{selectedPatient.patientId}</p>
              </div>
              <button onClick={() => setSelectedPatient(null)} className="text-text-muted hover:text-forest">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-warm-50 rounded-xl border border-warm-200">
                <div>
                  <span className="text-text-muted block text-[11px]">Age & Gender</span>
                  <span className="font-semibold text-forest">{selectedPatient.age} years · {selectedPatient.gender}</span>
                </div>
                <div>
                  <span className="text-text-muted block text-[11px]">Clinical Status</span>
                  <span className="font-semibold text-forest">{selectedPatient.status}</span>
                </div>
                <div>
                  <span className="text-text-muted block text-[11px]">Phone</span>
                  <span className="font-semibold text-forest">{selectedPatient.contact?.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-text-muted block text-[11px]">Smoking Status</span>
                  <span className="font-semibold text-forest">{selectedPatient.smokingStatus || 'Never'}</span>
                </div>
              </div>

              <div>
                <span className="font-semibold text-forest block mb-1">Symptoms:</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPatient.symptoms?.length > 0 ? (
                    selectedPatient.symptoms.map((s, i) => (
                      <span key={i} className="badge badge-sage text-[11px]">{s}</span>
                    ))
                  ) : (
                    <span className="text-text-muted">None recorded</span>
                  )}
                </div>
              </div>

              <div>
                <span className="font-semibold text-forest block mb-1">Medical History:</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPatient.medicalHistory?.length > 0 ? (
                    selectedPatient.medicalHistory.map((m, i) => (
                      <span key={i} className="badge badge-gray text-[11px]">{m}</span>
                    ))
                  ) : (
                    <span className="text-text-muted">None recorded</span>
                  )}
                </div>
              </div>

              {selectedPatient.notes && (
                <div>
                  <span className="font-semibold text-forest block mb-1">Physician Notes:</span>
                  <p className="p-2.5 bg-warm-50 rounded-lg text-text-secondary border border-warm-200">
                    {selectedPatient.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-warm-200 flex justify-end">
              <button onClick={() => setSelectedPatient(null)} className="btn-primary text-xs">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Patient Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-warm-300 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <h3 className="font-bold text-forest text-base">Register New Patient</h3>
              <button onClick={() => setShowAddModal(false)} className="text-text-muted hover:text-forest">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreatePatient} className="space-y-3">
              <div>
                <label className="input-label">Patient Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="input-label">Age</label>
                  <input
                    type="number"
                    required
                    min="0"
                    max="130"
                    placeholder="e.g. 45"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                  />
                </div>

                <div>
                  <label className="input-label">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="input-label">Phone</label>
                  <input
                    type="text"
                    placeholder="+1 (555) 000-0000"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>

                <div>
                  <label className="input-label">Email</label>
                  <input
                    type="email"
                    placeholder="patient@email.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="input-label">Clinical Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="Outpatient">Outpatient</option>
                    <option value="Admitted">Admitted</option>
                    <option value="Critical">Critical</option>
                    <option value="Discharged">Discharged</option>
                  </select>
                </div>

                <div>
                  <label className="input-label">Smoking Status</label>
                  <select
                    value={form.smokingStatus}
                    onChange={(e) => setForm({ ...form, smokingStatus: e.target.value })}
                  >
                    <option value="Never">Never</option>
                    <option value="Former">Former</option>
                    <option value="Current">Current</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="input-label">Symptoms (comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Persistent cough, Dyspnea, Low-grade fever"
                  value={form.symptoms}
                  onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Medical History (comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Asthma, Hypertension, Diabetes"
                  value={form.medicalHistory}
                  onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Physician Notes</label>
                <textarea
                  rows={2}
                  placeholder="Clinical observations or reason for imaging..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-warm-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs font-semibold">
                  Register Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DoctorLayout>
  )
}

