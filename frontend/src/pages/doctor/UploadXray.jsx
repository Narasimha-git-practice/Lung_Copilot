import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Upload, FileImage, AlertCircle, CheckCircle,
  Clock, ArrowRight, User, Stethoscope,
} from 'lucide-react'
import DoctorLayout from '../../layouts/DoctorLayout'
import { scansApi, patientsApi } from '../../services/api'

export default function DoctorUploadXray() {
  const navigate = useNavigate()
  const [patients, setPatients] = useState([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    patientsApi.list({ limit: 50 }).then((res) => {
      if (res.data?.patients) {
        setPatients(res.data.patients)
        if (res.data.patients.length > 0) {
          setSelectedPatientId(res.data.patients[0]._id)
        }
      }
    }).catch(() => {})
  }, [])

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/dicom']
    if (!allowed.includes(selected.type) && !selected.name.endsWith('.dcm')) {
      setError('Please upload a valid radiograph image (JPEG, PNG, WebP, or DICOM).')
      return
    }

    if (selected.size > 20 * 1024 * 1024) {
      setError('File size exceeds the 20MB limit.')
      return
    }

    setError(null)
    setFile(selected)
    setPreviewUrl(URL.createObjectURL(selected))
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) {
      setError('Please select an X-ray image to upload.')
      return
    }
    if (!selectedPatientId) {
      setError('Please select a patient for this radiograph.')
      return
    }

    setUploading(true)
    setError(null)
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('patientId', selectedPatientId)
      formData.append('clinicalNotes', clinicalNotes)

      const res = await scansApi.upload(formData, (event) => {
        const pct = Math.round((event.loaded * 100) / event.total)
        setProgress(pct)
      })

      if (res.data?.scan) {
        setSuccess('Radiograph successfully uploaded to MongoDB GridFS!')
        setTimeout(() => {
          navigate('/doctor/scan-history')
        }, 1500)
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Upload failed. Please check your connection.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <DoctorLayout title="Upload Chest Radiograph">
      <div className="p-6 max-w-3xl space-y-6">

        {/* Info card */}
        <div className="p-4 rounded-xl bg-pale-green border border-sage-200 text-forest text-xs flex items-center gap-3">
          <Stethoscope className="w-5 h-5 text-sage-600 flex-shrink-0" />
          <div>
            <p className="font-bold">GridFS Direct Ingestion</p>
            <p className="text-text-secondary mt-0.5">
              Images are streamed directly into the dedicated MongoDB GridFS bucket (<code className="bg-white/60 px-1 rounded">xrays</code>). Files remain strictly isolated under clinical RBAC.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 bg-pale-green border border-sage-200 text-forest text-xs rounded-xl flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-sage-600 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleUpload} className="card p-6 bg-white border border-warm-300 shadow-card space-y-5">

          {/* Patient Selection */}
          <div>
            <label className="input-label">Select Patient Record *</label>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              required
            >
              <option value="">-- Choose Patient --</option>
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientId}) — {p.age}y/{p.gender} [{p.status}]
                </option>
              ))}
            </select>
          </div>

          {/* File Dropzone */}
          <div>
            <label className="input-label">Chest Radiograph Image File *</label>
            <div className="border-2 border-dashed border-warm-300 rounded-2xl p-6 text-center hover:border-sage-400 transition-colors bg-warm-50/50">
              {previewUrl ? (
                <div className="space-y-3">
                  <div className="max-h-64 mx-auto rounded-xl overflow-hidden border border-warm-300 flex items-center justify-center bg-black/90 p-2">
                    <img src={previewUrl} alt="X-ray Preview" className="max-h-56 object-contain" />
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <span className="text-xs font-mono text-forest">{file?.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null)
                        setPreviewUrl(null)
                      }}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="cursor-pointer block space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-sage-100 flex items-center justify-center text-sage-600 mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-forest">Click to select or drag and drop radiograph</p>
                  <p className="text-xs text-text-muted">PA, AP, or Lateral views · DICOM, PNG, JPEG up to 20MB</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.dcm"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Clinical Notes */}
          <div>
            <label className="input-label">Clinical Indication / Examination Notes</label>
            <textarea
              rows={3}
              placeholder="e.g. Upright PA chest radiograph. Patient has 3-week history of productive cough, dyspnea on exertion. Suspected consolidation vs nodular opacity."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
            />
          </div>

          {/* Upload Progress */}
          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-forest font-medium">Streaming to GridFS...</span>
                <span className="font-mono text-sage-600 font-bold">{progress}%</span>
              </div>
              <div className="w-full bg-warm-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-sage-600 transition-all duration-200" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-warm-200">
            <button
              type="button"
              onClick={() => navigate('/doctor/dashboard')}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="btn-primary text-xs font-semibold py-2 px-5"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Save & Ingest Scan'}</span>
            </button>
          </div>

        </form>

      </div>
    </DoctorLayout>
  )
}

