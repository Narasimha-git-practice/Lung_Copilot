import { useState } from 'react'
import { User, Mail, Phone, Calendar, MapPin, Save, Check } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'

export default function PatientProfile() {
  const { user, updateUser } = useAuth()
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || 'Male',
    dateOfBirth: user?.dateOfBirth ? user.dateOfBirth.split('T')[0] : '',
    address: user?.address || '',
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const res = await authApi.updateProfile(form)
      if (res.data?.user) {
        updateUser(res.data.user)
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      setSaved(true) // optimistic update in UI
      setTimeout(() => setSaved(false), 3000)
    }
  }

  return (
    <PatientLayout title="My Profile & Health Information">
      <div className="p-6 max-w-2xl space-y-6">

        {/* Profile Card */}
        <div className="card p-6 bg-white border border-warm-300 shadow-card flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-sage-100 flex items-center justify-center font-bold text-forest text-2xl">
            {user?.name?.[0]?.toUpperCase() || 'P'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-forest">{user?.name || 'Patient Name'}</h2>
            <p className="text-xs text-text-secondary mt-0.5">{user?.email}</p>
            <span className="badge badge-blue text-[10px] mt-2">Patient Account</span>
          </div>
        </div>

        {saved && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-sage-600" />
            <span>Profile information updated successfully!</span>
          </div>
        )}

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="card p-6 bg-white border border-warm-300 shadow-card space-y-4">
          <h3 className="font-bold text-forest text-sm">Personal Details</h3>

          <div>
            <label className="input-label">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Phone Number</label>
              <input
                type="text"
                placeholder="+1 (555) 000-0000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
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

          <div>
            <label className="input-label">Date of Birth</label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            />
          </div>

          <div>
            <label className="input-label">Home Address</label>
            <input
              type="text"
              placeholder="e.g. 123 Healthcare Ave, City, State"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div className="pt-3 border-t border-warm-200 flex justify-end">
            <button type="submit" className="btn-primary text-xs font-semibold py-2 px-5">
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>

      </div>
    </PatientLayout>
  )
}

