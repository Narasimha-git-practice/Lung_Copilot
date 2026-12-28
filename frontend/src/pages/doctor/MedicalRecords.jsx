import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { Save, AlertCircle, Check, Search } from 'lucide-react'
import { patientsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function MedicalRecords() {
  const navigate = useNavigate()
  const outletCtx = useOutletContext() || {}
  const boundPatient = outletCtx.patient || null
  const refreshPatient = outletCtx.refreshPatient

  const [patient, setPatient] = useState(boundPatient)
  const [search, setSearch] = useState('')
  const [pickerList, setPickerList] = useState([])
  const [loadingPicker, setLoadingPicker] = useState(false)

  const [form, setForm] = useState({
    status: 'Outpatient',
    smokingStatus: 'Never',
    symptoms: '',
    medicalHistory: '',
    notes: '',
  })
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  usePageHeader(
    boundPatient ? `Medical Records · ${boundPatient.name}` : 'Medical Records',
    boundPatient ? `/doctor/patients/${boundPatient._id}/overview` : '/doctor/my-patients'
  )

  const populateForm = useCallback((p) => {
    setForm({
      status: p?.status || 'Outpatient',
      smokingStatus: p?.smokingStatus || 'Never',
      symptoms: Array.isArray(p?.symptoms) ? p.symptoms.join(', ') : '',
      medicalHistory: Array.isArray(p?.medicalHistory) ? p.medicalHistory.join(', ') : '',
      notes: p?.notes || '',
    })
    setDirty(false)
    setError('')
    setSuccess('')
  }, [])

  useEffect(() => {
    setPatient(boundPatient)
    if (boundPatient) populateForm(boundPatient)
  }, [boundPatient, populateForm])

  useEffect(() => {
    if (boundPatient) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoadingPicker(true)
      try {
        const res = await patientsApi.list(
          { limit: 25, ...(search.trim() && { search: search.trim() }) },
          { signal: controller.signal }
        )
        if (!controller.signal.aborted) setPickerList(res.data?.patients || [])
      } catch {
        // handled cleanly
      } finally {
        if (!controller.signal.aborted) setLoadingPicker(false)
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [boundPatient, search])

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setDirty(true)
    setSuccess('')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!patient?._id) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const payload = {
        status: form.status,
        smokingStatus: form.smokingStatus,
        symptoms: form.symptoms.split(',').map((s) => s.trim()).filter(Boolean),
        medicalHistory: form.medicalHistory.split(',').map((s) => s.trim()).filter(Boolean),
        notes: form.notes.trim(),
      }
      const res = await patientsApi.update(patient._id, payload)
      if (res.data?.patient) {
        setPatient(res.data.patient)
        populateForm(res.data.patient)
        setSuccess('Medical records updated.')
        refreshPatient?.()
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to update medical records.')
    } finally {
      setSaving(false)
    }
  }

  if (!patient) {
    return (
      <div className="p-4 sm:p-6 max-w-3xl space-y-4">
        <div className="card p-5 bg-white border border-warm-300 space-y-4">
          <div>
            <h2 className="text-base font-bold text-forest">Select a Patient Chart</h2>
            <p className="text-sm text-text-secondary mt-0.5">
              Choose an authorized patient to open and update their medical records.
            </p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search by patient name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 text-sm min-h-[44px]"
            />
          </div>
          {loadingPicker ? (
            <p className="text-sm text-text-muted">Loading patients...</p>
          ) : pickerList.length === 0 ? (
            <p className="text-sm text-text-muted">No authorized patients found.</p>
          ) : (
            <div className="divide-y divide-warm-100 border border-warm-200 rounded-xl overflow-hidden">
              {pickerList.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => navigate(`/doctor/patients/${p._id}/records`)}
                  className="w-full p-3.5 text-left hover:bg-warm-50 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-forest">{p.name}</p>
                    <p className="text-xs text-text-secondary font-mono">
                      {p.patientId} · {p.age}y/{p.gender} · {p.status}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-sage-600">Open chart →</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-5 animate-fade-in">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-warm-200">
          <div>
            <h3 className="text-base font-bold text-forest">Clinical History & Chart Notes</h3>
            <p className="text-xs text-text-secondary">
              Editing chart for {patient.name} ({patient.patientId})
            </p>
          </div>
          {dirty && <span className="badge badge-amber text-xs">Unsaved changes</span>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="input-label">Clinical Status</label>
            <select value={form.status} onChange={(e) => handleFieldChange('status', e.target.value)}>
              <option value="Outpatient">Outpatient</option>
              <option value="Admitted">Admitted</option>
              <option value="Critical">Critical</option>
              <option value="Discharged">Discharged</option>
            </select>
          </div>
          <div>
            <label className="input-label">Smoking Status</label>
            <select value={form.smokingStatus} onChange={(e) => handleFieldChange('smokingStatus', e.target.value)}>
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
            placeholder="e.g. Persistent cough, Dyspnea"
            value={form.symptoms}
            onChange={(e) => handleFieldChange('symptoms', e.target.value)}
          />
        </div>

        <div>
          <label className="input-label">Medical History (comma-separated)</label>
          <input
            type="text"
            placeholder="e.g. Asthma, Hypertension"
            value={form.medicalHistory}
            onChange={(e) => handleFieldChange('medicalHistory', e.target.value)}
          />
        </div>

        <div>
          <label className="input-label">Physician Notes</label>
          <textarea
            rows={4}
            placeholder="Clinical evaluation notes..."
            value={form.notes}
            onChange={(e) => handleFieldChange('notes', e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-warm-200">
          {dirty && (
            <button type="button" onClick={() => populateForm(patient)} className="btn-secondary min-h-[44px] text-sm">
              Reset
            </button>
          )}
          <button type="submit" disabled={saving || !dirty} className="btn-primary min-h-[44px] text-sm px-5">
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Records'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
