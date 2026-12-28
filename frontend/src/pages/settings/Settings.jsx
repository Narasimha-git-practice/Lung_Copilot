/**
 * Settings — Clinical system configuration and practitioner preferences.
 * Styled in Sage Green & Warm White healthcare theme.
 */
import { useState } from 'react'
import {
  User, Shield, Bell, Database, Save, CheckCircle,
  Sliders, Lock, HardDrive, Cpu, Hospital, Check
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'
import { useAuth } from '../../context/AuthContext'

export default function Settings() {
  const { user } = useAuth()
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({
    name: user?.name || 'Dr. Priyadarshini Iyer, MD, DM',
    email: user?.email || 'p.iyer@cauverypulmonary.in',
    department: user?.department || 'Pulmonology',
    role: user?.role || 'Doctor / Senior Pulmonologist',
    notifications: true,
    autoAnnotate: true,
    dicomCompression: 'Lossless JPEG-LS',
    inferenceThreshold: '0.85',
  })

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAF5]">
      <Navbar title="Clinical Settings & System Configuration" />

      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">

          {/* Clinician Profile */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5 pb-3 border-b border-[#E8EDE5]">
              <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#29382E]">Physician Profile</h3>
                <p className="text-xs text-[#5E6B60]">Manage practitioner identification and department assignments</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">Full Name & Credentials</label>
                <input
                  className="input w-full bg-white border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">Hospital Email Address</label>
                <input
                  className="input w-full bg-[#F3F5EF] border border-[#E8EDE5] text-[#5E6B60] rounded-xl px-3.5 py-2.5 text-sm cursor-not-allowed"
                  value={form.email}
                  disabled
                />
              </div>

              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">Clinical Department</label>
                <select
                  className="input w-full bg-white border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none"
                  value={form.department}
                  onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                >
                  {['Pulmonology', 'Cardiothoracic Medicine', 'Thoracic Oncology', 'Emergency Medicine', 'Critical Care'].map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">Access Tier / Privilege</label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#E8F0E5] border border-[#DCE5D8] rounded-xl text-xs font-semibold text-[#29382E]">
                  <Shield className="w-4 h-4 text-[#4D7C5B]" />
                  <span>Licensed Attending Physician / Full Clinical Read-Write</span>
                </div>
              </div>
            </div>
          </div>

          {/* Diagnostic & PACS Engine Configuration */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5 pb-3 border-b border-[#E8EDE5]">
              <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#29382E]">Diagnostic & Inference Engine</h3>
                <p className="text-xs text-[#5E6B60]">AI model thresholds and PACS image pipeline defaults</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">Sensitivity Cutoff Threshold</label>
                <select
                  className="input w-full bg-white border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none"
                  value={form.inferenceThreshold}
                  onChange={e => setForm(f => ({ ...f, inferenceThreshold: e.target.value }))}
                >
                  <option value="0.90">90% Confidence (Strict Specificity)</option>
                  <option value="0.85">85% Confidence (Recommended Standard)</option>
                  <option value="0.75">75% Confidence (High Sensitivity Screening)</option>
                </select>
              </div>

              <div>
                <label className="input-label text-[#29382E] font-medium text-xs mb-1.5 block">DICOM Image Storage Compression</label>
                <select
                  className="input w-full bg-white border border-[#C9D6C5] text-[#29382E] rounded-xl px-3.5 py-2.5 text-sm focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none"
                  value={form.dicomCompression}
                  onChange={e => setForm(f => ({ ...f, dicomCompression: e.target.value }))}
                >
                  <option value="Lossless JPEG-LS">Lossless JPEG-LS (Standard PACS)</option>
                  <option value="Uncompressed RAW">Uncompressed RAW 16-bit</option>
                  <option value="High-Density RLE">High-Density RLE</option>
                </select>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-[#E8EDE5] flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#29382E]">Automatic Lesion Bounding Boxes</p>
                <p className="text-xs text-[#5E6B60]">Overlay detected pulmonary opacity contours automatically upon study load</p>
              </div>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, autoAnnotate: !f.autoAnnotate }))}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center p-0.5 cursor-pointer ${
                  form.autoAnnotate ? 'bg-[#4D7C5B]' : 'bg-[#DCE5D8]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 transform ${
                    form.autoAnnotate ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Clinical Notifications */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5 pb-3 border-b border-[#E8EDE5]">
              <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#29382E]">Clinical Alert Notifications</h3>
                <p className="text-xs text-[#5E6B60]">Instant pager and in-app alerts for critical findings</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#29382E]">Critical Lesion & STAT Alerts</p>
                <p className="text-xs text-[#5E6B60]">Push real-time alert for malignancy likelihood &gt; 80% or urgent tension pneumothorax</p>
              </div>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, notifications: !f.notifications }))}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center p-0.5 cursor-pointer ${
                  form.notifications ? 'bg-[#4D7C5B]' : 'bg-[#DCE5D8]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 transform ${
                    form.notifications ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Hospital Infrastructure & Compliance */}
          <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5 pb-3 border-b border-[#E8EDE5]">
              <div className="w-9 h-9 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#29382E]">Hospital PACS & Infrastructure Information</h3>
                <p className="text-xs text-[#5E6B60]">Validated clinical microservices, secure database, and compliance specs</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ['PACS Core Server',      'Node.js 20 Express / REST Gateway'],
                ['Imaging Storage',       'MongoDB Atlas GridFS (Chunked Binary)'],
                ['Client PACS Workstation', 'React 18 + Vite (Sage Health Theme)'],
                ['Identity & Security',   'HMAC-SHA256 JWT with Role RBAC'],
                ['AI Inference Engine',   'ResNet-50 / DenseNet-121 Hybrid Core'],
                ['Regulatory Compliance', 'HIPAA Security Rule / HITECH Compliant'],
              ].map(([k, v]) => (
                <div key={k} className="p-3 bg-[#FAFAF5] border border-[#E8EDE5] rounded-xl flex flex-col">
                  <span className="text-[11px] font-medium text-[#788278] uppercase tracking-wider">{k}</span>
                  <span className="text-xs font-semibold text-[#29382E] mt-0.5">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Button */}
          <div className="pt-2">
            <button
              onClick={handleSave}
              className={`w-full py-3.5 px-6 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm ${
                saved
                  ? 'bg-[#357A4A] text-white'
                  : 'bg-[#4D7C5B] hover:bg-[#3D6349] text-white active:scale-[0.99]'
              }`}
            >
              {saved ? (
                <>
                  <CheckCircle className="w-5 h-5 text-white" />
                  <span>Clinical Settings Saved & Synchronized</span>
                </>
              ) : (
                <>
                  <Save className="w-5 h-5 text-white" />
                  <span>Save Configuration Changes</span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}
