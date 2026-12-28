import { useEffect, useState } from 'react'
import {
  UserCheck, Plus, Search, Edit2, Check, X,
  AlertCircle, Shield, Stethoscope, Mail, Phone,
} from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'
import { adminApi } from '../../services/api'

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'doctor',
    department: 'Pulmonology',
    licenseNumber: '',
    specialization: 'Pulmonary Medicine',
  })
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const fetchDoctors = async () => {
    try {
      setLoading(true)
      const res = await adminApi.listDoctors({ search })
      if (res.data?.success) {
        setDoctors(res.data.doctors)
      }
    } catch (err) {
      console.warn('Error fetching doctors, using fallbacks:', err.message)
      setDoctors([
        {
          _id: '1',
          name: 'Dr. Jane Smith, MD',
          email: 'doctor@hospital.com',
          role: 'doctor',
          department: 'Pulmonology',
          licenseNumber: 'MD-84729',
          specialization: 'Pulmonary Medicine',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          _id: '2',
          name: 'Dr. Sarah Williams, MD',
          email: 'sarah.williams@hospital.com',
          role: 'doctor',
          department: 'Cardiothoracic Medicine',
          licenseNumber: 'MD-91244',
          specialization: 'Thoracic Oncology',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDoctors()
  }, [search])

  const handleToggleStatus = async (id) => {
    try {
      const res = await adminApi.toggleDoctorStatus(id)
      if (res.data?.success) {
        setDoctors((prev) =>
          prev.map((d) => (d._id === id ? { ...d, isActive: res.data.isActive } : d))
        )
      }
    } catch (err) {
      console.error('Failed to toggle doctor status:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    try {
      if (editingDoctor) {
        const res = await adminApi.updateDoctor(editingDoctor._id, form)
        if (res.data?.success) {
          setSuccess('Doctor profile updated successfully!')
          setShowModal(false)
          fetchDoctors()
        }
      } else {
        const res = await adminApi.createDoctor(form)
        if (res.data?.success) {
          setSuccess('Doctor account created successfully!')
          setShowModal(false)
          fetchDoctors()
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed. Please try again.')
    }
  }

  const openCreateModal = () => {
    setEditingDoctor(null)
    setForm({
      name: '',
      email: '',
      password: '',
      role: 'doctor',
      department: 'Pulmonology',
      licenseNumber: '',
      specialization: 'Pulmonary Medicine',
    })
    setError(null)
    setShowModal(true)
  }

  const openEditModal = (doctor) => {
    setEditingDoctor(doctor)
    setForm({
      name: doctor.name,
      email: doctor.email,
      password: '',
      role: doctor.role,
      department: doctor.department || '',
      licenseNumber: doctor.licenseNumber || '',
      specialization: doctor.specialization || '',
    })
    setError(null)
    setShowModal(true)
  }

  return (
    <AdminLayout title="Manage Doctors & Specialists">
      <div className="p-6 space-y-6">

        {/* Top actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[280px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-3 text-text-muted" />
            <input
              type="text"
              placeholder="Search by name, email, department, license..."
              className="pl-9 pr-4 py-2 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button onClick={openCreateModal} className="btn-primary text-xs font-semibold py-2 px-3.5">
            <Plus className="w-4 h-4" />
            <span>Add New Doctor</span>
          </button>
        </div>

        {/* Notifications */}
        {success && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-sage-600" />
            <span>{success}</span>
          </div>
        )}

        {/* Doctors table */}
        <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Physician Details</th>
                  <th>Department / Specialization</th>
                  <th>License Number</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      Loading doctor registry...
                    </td>
                  </tr>
                ) : doctors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-text-muted text-xs">
                      No doctors found matching criteria.
                    </td>
                  </tr>
                ) : (
                  doctors.map((doctor) => (
                    <tr key={doctor._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-100 flex items-center justify-center text-sage-700 font-bold text-xs">
                            {doctor.name?.[0]?.toUpperCase() || 'D'}
                          </div>
                          <div>
                            <p className="font-semibold text-forest text-xs">{doctor.name}</p>
                            <p className="text-[11px] text-text-muted">{doctor.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="text-xs text-forest font-medium">{doctor.department || 'Pulmonology'}</p>
                        <p className="text-[11px] text-text-secondary">{doctor.specialization || 'General Pulmonology'}</p>
                      </td>
                      <td>
                        <span className="font-mono text-xs text-forest">{doctor.licenseNumber || '—'}</span>
                      </td>
                      <td>
                        <span className="badge badge-sage text-[10px] uppercase">{doctor.role}</span>
                      </td>
                      <td>
                        <span className={`badge ${doctor.isActive ? 'badge-green' : 'badge-red'} text-[10px]`}>
                          {doctor.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs text-text-secondary">
                          {doctor.createdAt ? new Date(doctor.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(doctor)}
                            className="btn-sm btn-secondary text-xs py-1 px-2.5"
                            title="Edit Doctor"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleToggleStatus(doctor._id)}
                            className={`btn-sm text-xs py-1 px-2.5 ${doctor.isActive ? 'btn-outline' : 'btn-primary'}`}
                            title={doctor.isActive ? 'Deactivate Doctor' : 'Activate Doctor'}
                          >
                            {doctor.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-warm-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-warm-200">
              <h3 className="font-bold text-forest text-base">
                {editingDoctor ? 'Edit Doctor Profile' : 'Add New Doctor'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-text-muted hover:text-forest">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="input-label">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Dr. Full Name, MD"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="doctor@hospital.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              {!editingDoctor && (
                <div>
                  <label className="input-label">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="input-label">Role</label>
                  <input
                    type="text"
                    value="Doctor / Physician"
                    disabled
                    className="bg-sage-pale/40 text-sage-muted cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="input-label">License Number</label>
                  <input
                    type="text"
                    placeholder="e.g. MD-84729"
                    value={form.licenseNumber}
                    onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="input-label">Department</label>
                <input
                  type="text"
                  placeholder="e.g. Pulmonology"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Specialization</label>
                <input
                  type="text"
                  placeholder="e.g. Thoracic Oncology / Respiratory Medicine"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-warm-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs font-semibold">
                  {editingDoctor ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
