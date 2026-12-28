import { useState, useEffect } from 'react'
import { Save, Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function PatientProfile() {
  usePageHeader('My Profile', '/patient/home')
  const { user, updateUser } = useAuth()

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || 'Other',
    dateOfBirth: user?.dateOfBirth ? user.dateOfBirth.split('T')[0] : '',
    address: user?.address || '',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  // Sync form only on initial user hydrate when untouched
  useEffect(() => {
    if (!user) return
    setForm((prev) => ({
      name: prev.name || user.name || '',
      email: user.email || '',
      phone: prev.phone || user.phone || '',
      gender: prev.gender || user.gender || 'Other',
      dateOfBirth: prev.dateOfBirth || (user.dateOfBirth ? user.dateOfBirth.split('T')[0] : ''),
      address: prev.address || user.address || '',
    }))
  }, [user])

  const saveProfile = async () => {
    setError('')
    setSaved(false)
    if (!form.name.trim()) {
      setError('Full name is required.')
      return
    }

    setSaving(true)
    try {
      const res = await authApi.updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth || null,
        address: form.address.trim(),
      })
      if (res.data?.success && res.data?.user) {
        updateUser(res.data.user)
        setSaved(true)
      } else {
        setError('Server did not confirm profile save. Your changes were kept locally — please retry.')
      }
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Failed to save profile changes. Unsaved edits are preserved so you can retry.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    saveProfile()
  }

  return (
    <div className="p-4 sm:p-6 max-w-2xl space-y-5 animate-fade-in">
      <div className="card p-5 bg-white border border-warm-300 shadow-card flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-sage-100 flex items-center justify-center font-bold text-forest text-xl flex-shrink-0">
          {user?.name?.[0]?.toUpperCase() || 'P'}
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-forest truncate">{user?.name || 'Patient'}</h2>
          <p className="text-sm text-text-secondary truncate">{user?.email}</p>
          {user?.patientProfileId?.patientId && (
            <span className="badge badge-sage font-mono text-xs mt-1.5">
              Chart ID: {user.patientProfileId.patientId}
            </span>
          )}
        </div>
      </div>

      {saved && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span>Profile updated and saved to your chart.</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={saveProfile} disabled={saving} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-4">
        <h3 className="font-bold text-forest text-base">Personal Information</h3>

        <div>
          <label className="input-label">Full Name *</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value })
              setSaved(false)
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="input-label">Phone Number</label>
            <input
              type="text"
              placeholder="+1 (555) 000-0000"
              value={form.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value })
                setSaved(false)
              }}
            />
          </div>

          <div>
            <label className="input-label">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => {
                setForm({ ...form, gender: e.target.value })
                setSaved(false)
              }}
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
            onChange={(e) => {
              setForm({ ...form, dateOfBirth: e.target.value })
              setSaved(false)
            }}
          />
        </div>

        <div>
          <label className="input-label">Home Address</label>
          <input
            type="text"
            placeholder="Street, City, State"
            value={form.address}
            onChange={(e) => {
              setForm({ ...form, address: e.target.value })
              setSaved(false)
            }}
          />
        </div>

        <div className="pt-3 border-t border-warm-200 flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary min-h-[44px] text-sm font-semibold px-5">
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
