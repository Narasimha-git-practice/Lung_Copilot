import { useState, useEffect, useCallback } from 'react'
import {
  Save, Shield, Database, Lock, Check, AlertCircle, RefreshCw, Users,
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function AdminSettings() {
  usePageHeader('Application Settings', '/admin/dashboard')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    facilityName: '',
    departmentName: '',
    allowPatientSelfRegistration: true,
    requirePhysicianApprovalForReports: true,
  })
  const [readOnlyInfo, setReadOnlyInfo] = useState({
    maxScanFileSizeMb: 20,
    gridfsBucket: 'xrays',
    densenetConfigured: false,
    gradcamConfigured: false,
    vqaConfigured: false,
  })
  const [identityAudit, setIdentityAudit] = useState(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [repairMsg, setRepairMsg] = useState('')

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.getSettings()
      if (res.data?.settings) {
        setForm({
          facilityName: res.data.settings.facilityName || '',
          departmentName: res.data.settings.departmentName || '',
          allowPatientSelfRegistration: Boolean(res.data.settings.allowPatientSelfRegistration),
          requirePhysicianApprovalForReports: Boolean(res.data.settings.requirePhysicianApprovalForReports),
        })
      }
      if (res.data?.readOnlySystemInfo) {
        setReadOnlyInfo(res.data.readOnlySystemInfo)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load server settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaved(false)
    setSaving(true)
    try {
      const res = await adminApi.updateSettings(form)
      if (res.data?.success && res.data?.settings) {
        setForm({
          facilityName: res.data.settings.facilityName,
          departmentName: res.data.settings.departmentName,
          allowPatientSelfRegistration: Boolean(res.data.settings.allowPatientSelfRegistration),
          requirePhysicianApprovalForReports: Boolean(res.data.settings.requirePhysicianApprovalForReports),
        })
        setSaved(true)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  const runIdentityAudit = async () => {
    setAuditLoading(true)
    setRepairMsg('')
    try {
      const res = await adminApi.identityAudit()
      setIdentityAudit(res.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Identity audit failed.')
    } finally {
      setAuditLoading(false)
    }
  }

  const handleRepairNewProfile = async (userId) => {
    setRepairMsg('')
    try {
      await adminApi.repairIdentityLink({ userId, createNewProfile: true })
      setRepairMsg('Created and linked dedicated Patient profile cleanly.')
      runIdentityAudit()
    } catch (err) {
      setError(err.response?.data?.message || 'Repair failed.')
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-6 animate-fade-in">
      {saved && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600" />
          <span>Settings saved and verified on server.</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadSettings} className="btn-secondary min-h-[36px] text-xs">
            Retry
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
          <h2 className="font-bold text-forest text-base flex items-center gap-2">
            <Shield className="w-4 h-4 text-sage-600" />
            <span>Facility & Department (Persisted)</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Facility Name *</label>
              <input
                type="text"
                required
                disabled={loading}
                value={form.facilityName}
                onChange={(e) => {
                  setForm({ ...form, facilityName: e.target.value })
                  setSaved(false)
                }}
              />
            </div>

            <div>
              <label className="input-label">Primary Department *</label>
              <input
                type="text"
                required
                disabled={loading}
                value={form.departmentName}
                onChange={(e) => {
                  setForm({ ...form, departmentName: e.target.value })
                  setSaved(false)
                }}
              />
            </div>
          </div>
        </div>

        <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
          <h2 className="font-bold text-forest text-base flex items-center gap-2">
            <Lock className="w-4 h-4 text-sage-600" />
            <span>Access Control Policies (Persisted)</span>
          </h2>

          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 mt-1 rounded text-sage-600 focus:ring-sage-500"
                checked={form.allowPatientSelfRegistration}
                onChange={(e) => {
                  setForm({ ...form, allowPatientSelfRegistration: e.target.checked })
                  setSaved(false)
                }}
              />
              <div>
                <p className="text-sm font-semibold text-forest">Allow Patient Self-Registration</p>
                <p className="text-xs text-text-secondary">
                  Enforced server-side on /api/v1/auth/register and reflected on the login screen.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 mt-1 rounded text-sage-600 focus:ring-sage-500"
                checked={form.requirePhysicianApprovalForReports}
                onChange={(e) => {
                  setForm({ ...form, requirePhysicianApprovalForReports: e.target.checked })
                  setSaved(false)
                }}
              />
              <div>
                <p className="text-sm font-semibold text-forest">Require Physician Finalization & Release for Reports</p>
                <p className="text-xs text-text-secondary">
                  Drafts and private finalized reports stay hidden from patients unless explicitly released.
                </p>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={loading || saving} className="btn-primary min-h-[44px] text-sm font-semibold px-5">
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Read-Only Environment Configuration */}
      <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
        <h2 className="font-bold text-forest text-base flex items-center gap-2">
          <Database className="w-4 h-4 text-sage-600" />
          <span>Server Configuration (Read-Only Environment)</span>
        </h2>
        <p className="text-xs text-text-secondary">
          These storage limits and external Python AI service endpoints are controlled by backend environment variables and cannot be changed from the browser.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 flex justify-between">
            <span className="text-text-secondary">GridFS Bucket / Max Upload</span>
            <span className="font-mono font-semibold text-forest">
              {readOnlyInfo.gridfsBucket} / {readOnlyInfo.maxScanFileSizeMb} MB
            </span>
          </div>
          <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 flex justify-between">
            <span className="text-text-secondary">DenseNet-121 Endpoint</span>
            <span className={`badge ${readOnlyInfo.densenetConfigured ? 'badge-green' : 'badge-amber'}`}>
              {readOnlyInfo.densenetConfigured ? 'Configured' : 'not_configured'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 flex justify-between">
            <span className="text-text-secondary">Grad-CAM Endpoint</span>
            <span className={`badge ${readOnlyInfo.gradcamConfigured ? 'badge-green' : 'badge-amber'}`}>
              {readOnlyInfo.gradcamConfigured ? 'Configured' : 'not_configured'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-warm-50 border border-warm-200 flex justify-between">
            <span className="text-text-secondary">Medical VQA Endpoint</span>
            <span className={`badge ${readOnlyInfo.vqaConfigured ? 'badge-green' : 'badge-amber'}`}>
              {readOnlyInfo.vqaConfigured ? 'Configured' : 'not_configured'}
            </span>
          </div>
        </div>
      </div>

      {/* Patient Identity Audit & Explicit Repair */}
      <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-forest text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-sage-600" />
              <span>Patient Identity Link Audit (Dry-Run)</span>
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Detect orphaned patient user accounts or broken links without silently merging charts.
            </p>
          </div>
          <button type="button" onClick={runIdentityAudit} disabled={auditLoading} className="btn-secondary min-h-[40px] text-xs px-3.5">
            <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
            <span>Run Dry-Run Audit</span>
          </button>
        </div>

        {repairMsg && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl">
            {repairMsg}
          </div>
        )}

        {identityAudit && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 bg-warm-50 rounded-lg border border-warm-200">
                <span className="text-text-muted block">Checked</span>
                <strong className="text-sm text-forest">{identityAudit.checkedUsers}</strong>
              </div>
              <div className="p-2.5 bg-warm-50 rounded-lg border border-warm-200">
                <span className="text-text-muted block">Valid Links</span>
                <strong className="text-sm text-forest">{identityAudit.validCount}</strong>
              </div>
              <div className="p-2.5 bg-warm-50 rounded-lg border border-warm-200">
                <span className="text-text-muted block">Orphaned Users</span>
                <strong className="text-sm text-amber-700">{identityAudit.orphanedUsers?.length || 0}</strong>
              </div>
              <div className="p-2.5 bg-warm-50 rounded-lg border border-warm-200">
                <span className="text-text-muted block">Ambiguous Matches</span>
                <strong className="text-sm text-rose-700">{identityAudit.ambiguousMatches?.length || 0}</strong>
              </div>
            </div>

            {identityAudit.orphanedUsers?.map((u) => (
              <div key={u.userId} className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-forest">{u.name} ({u.email})</p>
                  <p className="text-text-secondary">Missing linked Patient chart.</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRepairNewProfile(u.userId)}
                  className="btn-primary btn-sm min-h-[36px] text-xs"
                >
                  Create & Link Profile
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
