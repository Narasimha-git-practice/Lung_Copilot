import { useState, useEffect } from 'react'
import { Save, User, Shield, Cpu, Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { authApi, predictionsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function Settings() {
  usePageHeader('Physician Settings', '/doctor/dashboard')
  const { user, updateUser } = useAuth()

  const [form, setForm] = useState({
    name: user?.name || '',
    department: user?.department || 'Pulmonology',
    specialization: user?.specialization || '',
  })
  const [aiStatus, setAiStatus] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        department: user.department || 'Pulmonology',
        specialization: user.specialization || '',
      })
    }
    predictionsApi
      .status()
      .then((res) => setAiStatus(res.data))
      .catch(() => {})
  }, [user])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSaved(false)
    setSaving(true)

    try {
      const res = await authApi.updateProfile({
        name: form.name.trim(),
        department: form.department,
        specialization: form.specialization.trim(),
      })
      if (res.data?.success && res.data?.user) {
        updateUser(res.data.user)
        setSaved(true)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save physician profile settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-6 animate-fade-in">
      {saved && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600" />
          <span>Physician profile updated successfully.</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="card p-5 bg-white border border-warm-300 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-warm-200">
            <div className="w-9 h-9 rounded-xl bg-sage-100 text-sage-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-forest">Clinician Profile</h2>
              <p className="text-xs text-text-secondary">Persisted to your physician account</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }))
                  setSaved(false)
                }}
              />
            </div>

            <div>
              <label className="input-label">License Number (Admin Managed)</label>
              <input
                type="text"
                disabled
                value={user?.licenseNumber || 'Not listed'}
                className="bg-warm-50 text-text-muted cursor-not-allowed"
              />
            </div>

            <div>
              <label className="input-label">Clinical Department</label>
              <select
                value={form.department}
                onChange={(e) => {
                  setForm((f) => ({ ...f, department: e.target.value }))
                  setSaved(false)
                }}
              >
                {['Pulmonology', 'Cardiothoracic Medicine', 'Thoracic Oncology', 'Emergency Medicine', 'Critical Care'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="input-label">Specialization</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => {
                  setForm((f) => ({ ...f, specialization: e.target.value }))
                  setSaved(false)
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2.5 bg-sage-50 border border-sage-200 rounded-xl text-xs font-semibold text-forest">
            <Shield className="w-4 h-4 text-sage-600" />
            <span>Attending Physician · Authorized Chart & Report Signing</span>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary min-h-[44px] text-sm font-semibold px-5">
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      <div className="card p-5 bg-white border border-warm-300 space-y-3">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-sage-600" />
          <h3 className="text-sm font-bold text-forest">AI Provider Readiness (Read-Only)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 flex justify-between">
            <span>DenseNet-121 Inference</span>
            <span className={`badge ${aiStatus?.densenetConfigured ? 'badge-green' : 'badge-amber'}`}>
              {aiStatus?.densenetConfigured ? 'Configured' : 'not_configured'}
            </span>
          </div>
          <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 flex justify-between">
            <span>Medical VQA</span>
            <span className={`badge ${aiStatus?.vqaConfigured ? 'badge-green' : 'badge-amber'}`}>
              {aiStatus?.vqaConfigured ? 'Configured' : 'not_configured'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
