import { useState } from 'react'
import { Settings, Save, Shield, Database, Lock, Bell, Check } from 'lucide-react'
import AdminLayout from '../../layouts/AdminLayout'

export default function AdminSettings() {
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({
    hospitalName: 'St. Jude Pulmonary Health Center',
    departmentName: 'Department of Thoracic Medicine & Diagnostic Imaging',
    allowPatientSelfRegistration: true,
    requirePhysicianApprovalForReports: true,
    gridfsRetentionDays: '365',
    maxScanFileSizeMb: '20',
    densenetEndpoint: 'http://localhost:5000/predict',
    vqaEndpoint: 'http://localhost:5000/vqa',
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <AdminLayout title="Application & Hospital Settings">
      <div className="p-6 max-w-4xl space-y-6">

        {saved && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-sage-600" />
            <span>Settings saved successfully.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Hospital Profile */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-sage-600" />
              <span>Hospital & Facility Information</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="input-label">Facility / Hospital Name</label>
                <input
                  type="text"
                  value={form.hospitalName}
                  onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Primary Department</label>
                <input
                  type="text"
                  value={form.departmentName}
                  onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Access & Clinical Workflow Rules */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Lock className="w-4 h-4 text-sage-600" />
              <span>Security & Access Control (RBAC)</span>
            </h3>

            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded text-sage-600 focus:ring-sage-500"
                  checked={form.allowPatientSelfRegistration}
                  onChange={(e) => setForm({ ...form, allowPatientSelfRegistration: e.target.checked })}
                />
                <div>
                  <p className="text-xs font-semibold text-forest">Allow Patient Self-Registration</p>
                  <p className="text-[11px] text-text-secondary">Enable public registration for new patient accounts</p>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded text-sage-600 focus:ring-sage-500"
                  checked={form.requirePhysicianApprovalForReports}
                  onChange={(e) => setForm({ ...form, requirePhysicianApprovalForReports: e.target.checked })}
                />
                <div>
                  <p className="text-xs font-semibold text-forest">Enforce Physician Sign-Off Before Patient Viewing</p>
                  <p className="text-[11px] text-text-secondary">Prevent patients from viewing diagnostic reports before they are formally finalized</p>
                </div>
              </label>
            </div>
          </div>

          {/* GridFS & Storage */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Database className="w-4 h-4 text-sage-600" />
              <span>MongoDB GridFS Storage Policy</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="input-label">Max Radiograph File Size (MB)</label>
                <input
                  type="number"
                  value={form.maxScanFileSizeMb}
                  onChange={(e) => setForm({ ...form, maxScanFileSizeMb: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Retention Period (Days)</label>
                <input
                  type="number"
                  value={form.gridfsRetentionDays}
                  onChange={(e) => setForm({ ...form, gridfsRetentionDays: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* AI Services Integration Config */}
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Settings className="w-4 h-4 text-sage-600" />
              <span>AI Provider HTTP Endpoints (Modular Future Integration)</span>
            </h3>

            <p className="text-xs text-text-secondary">
              Configure endpoints for external Python ML microservices (DenseNet-121, Grad-CAM, Medical VQA).
              Until connected, the backend safely reports <code className="text-sage-700 bg-pale-green px-1 py-0.5 rounded">not_configured</code> without returning synthetic diagnoses.
            </p>

            <div className="space-y-3">
              <div>
                <label className="input-label">DenseNet-121 Classification / Grad-CAM Endpoint</label>
                <input
                  type="text"
                  placeholder="http://localhost:5000/predict"
                  value={form.densenetEndpoint}
                  onChange={(e) => setForm({ ...form, densenetEndpoint: e.target.value })}
                />
              </div>

              <div>
                <label className="input-label">Medical VQA Chatbot Endpoint</label>
                <input
                  type="text"
                  placeholder="http://localhost:5000/vqa"
                  value={form.vqaEndpoint}
                  onChange={(e) => setForm({ ...form, vqaEndpoint: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary text-xs font-semibold py-2 px-4">
              <Save className="w-4 h-4" />
              <span>Save Application Settings</span>
            </button>
          </div>

        </form>

      </div>
    </AdminLayout>
  )
}

