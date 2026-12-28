import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Search, Edit2, Check, AlertCircle, RefreshCw,
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Pulmonology',
    licenseNumber: '',
    specialization: 'Pulmonary Medicine',
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const openCreateModal = () => {
    setEditingDoctor(null)
    setForm({
      name: '',
      email: '',
      password: '',
      department: 'Pulmonology',
      licenseNumber: '',
      specialization: 'Pulmonary Medicine',
    })
    setError('')
    setShowModal(true)
  }

  usePageHeader(
    'Manage Doctors',
    '/admin/dashboard',
    <button type="button" onClick={openCreateModal} className="btn-primary min-h-[40px] btn-sm text-xs px-3.5">
      <Plus className="w-4 h-4" />
      <span>Add Doctor</span>
    </button>
  )

  const fetchDoctors = useCallback(async () => {
    setLoading(true)
    setFetchError('')
    try {
      const res = await adminApi.listDoctors({ search })
      if (res.data?.success) {
        setDoctors(res.data.doctors || [])
      }
    } catch (err) {
      setDoctors([])
      setFetchError(err.response?.data?.message || 'Unable to load doctor accounts.')
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    const t = setTimeout(() => fetchDoctors(), 250)
    return () => clearTimeout(t)
  }, [fetchDoctors])

  const handleToggleStatus = async (id) => {
    setError('')
    try {
      const res = await adminApi.toggleDoctorStatus(id)
      if (res.data?.success) {
        setDoctors((prev) =>
          prev.map((d) => (d._id === id ? { ...d, isActive: res.data.isActive } : d))
        )
      }
    } catch (err) {
      setFetchError(err.response?.data?.message || 'Failed to update doctor status.')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setSaving(true)

    try {
      if (editingDoctor) {
        const res = await adminApi.updateDoctor(editingDoctor._id, form)
        if (res.data?.success) {
          setSuccess('Doctor profile updated successfully.')
          setShowModal(false)
          fetchDoctors()
        }
      } else {
        const res = await adminApi.createDoctor({ ...form, role: 'doctor' })
        if (res.data?.success) {
          setSuccess('Doctor account created successfully.')
          setShowModal(false)
          fetchDoctors()
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed. Please check the form.')
    } finally {
      setSaving(false)
    }
  }

  const openEditModal = (doctor) => {
    setEditingDoctor(doctor)
    setForm({
      name: doctor.name,
      email: doctor.email,
      password: '',
      department: doctor.department || '',
      licenseNumber: doctor.licenseNumber || '',
      specialization: doctor.specialization || '',
    })
    setError('')
    setShowModal(true)
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search by name, email, department, license..."
            className="input pl-9 pr-4 py-2 text-sm min-h-[44px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button type="button" onClick={fetchDoctors} className="btn-secondary min-h-[44px] text-sm px-3.5">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {success && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600" />
          <span>{success}</span>
        </div>
      )}

      {fetchError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <span>{fetchError}</span>
          <button type="button" onClick={fetchDoctors} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Physician</th>
                <th>Department & License</th>
                <th>Specialization</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-text-muted text-sm">
                    Loading doctors...
                  </td>
                </tr>
              ) : doctors.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-text-muted text-sm">
                    No doctor accounts found.
                  </td>
                </tr>
              ) : (
                doctors.map((doc) => (
                  <tr key={doc._id}>
                    <td>
                      <p className="font-semibold text-forest text-sm">{doc.name}</p>
                      <p className="text-xs text-text-muted">{doc.email}</p>
                    </td>
                    <td>
                      <p className="text-sm text-forest font-medium">{doc.department || 'Pulmonology'}</p>
                      <p className="text-xs font-mono text-text-secondary">{doc.licenseNumber || '—'}</p>
                    </td>
                    <td>
                      <span className="text-sm text-text-secondary">{doc.specialization || '—'}</span>
                    </td>
                    <td>
                      <span className={`badge text-xs ${doc.isActive ? 'badge-green' : 'badge-red'}`}>
                        {doc.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(doc)}
                          className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(doc._id)}
                          className={`btn-sm min-h-[38px] text-xs px-3 ${doc.isActive ? 'btn-secondary' : 'btn-primary'}`}
                        >
                          {doc.isActive ? 'Deactivate' : 'Activate'}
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

      <AccessibleModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingDoctor ? 'Edit Doctor Account' : 'Create Doctor Account'}
        footer={
          <>
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary min-h-[44px] text-sm">
              Cancel
            </button>
            <button type="submit" form="admin-doctor-form" disabled={saving} className="btn-primary min-h-[44px] text-sm">
              {saving ? 'Saving...' : editingDoctor ? 'Save Changes' : 'Create Doctor'}
            </button>
          </>
        }
      >
        <form id="admin-doctor-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="input-label">Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Dr. Jane Smith, MD"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Email Address *</label>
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
              <label className="input-label">Initial Password *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="input-label">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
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
            <label className="input-label">Specialization</label>
            <input
              type="text"
              value={form.specialization}
              onChange={(e) => setForm({ ...form, specialization: e.target.value })}
            />
          </div>
        </form>
      </AccessibleModal>
    </div>
  )
}
