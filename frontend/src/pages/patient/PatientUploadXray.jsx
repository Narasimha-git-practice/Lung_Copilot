import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, FileImage, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { scansApi, authApi } from '../../services/api'
import { useAuth } from '../../context/AuthContext'

export default function PatientUploadXray() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return

    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(selected.type)) {
      setError('Please upload a valid image (JPEG, PNG, or WebP).')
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

    // Get linked patientProfileId
    const patientProfileId = user?.patientProfileId?._id || user?.patientProfileId
    if (!patientProfileId) {
      setError('Your patient health profile is not linked. Please update your profile.')
      return
    }

    setUploading(true)
    setError(null)
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('patientId', patientProfileId)
      formData.append('clinicalNotes', clinicalNotes)

      const res = await scansApi.upload(formData, (event) => {
        const pct = Math.round((event.loaded * 100) / event.total)
        setProgress(pct)
      })

      if (res.data?.scan) {
        setSuccess('Your chest X-ray has been uploaded securely and saved for your doctor!')
        setTimeout(() => {
          navigate('/patient/my-results')
        }, 1500)
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <PatientLayout title="Upload Your Chest X-Ray">
      <div className="p-6 max-w-2xl space-y-6">

        <div className="p-5 rounded-2xl bg-white border border-warm-300 shadow-card">
          <h2 className="text-base font-bold text-forest">Patient Radiograph Ingestion</h2>
          <p className="text-xs text-text-secondary mt-1">
            Upload your digital chest radiograph (PA or AP view) for physician review. Files are stored securely in encrypted MongoDB GridFS.
          </p>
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

        <form onSubmit={handleUpload} className="card p-6 bg-white border border-warm-300 shadow-card space-y-4">

          {/* Upload Dropzone */}
          <div>
            <label className="input-label">Select Your Chest X-Ray File *</label>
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
                  <p className="text-sm font-bold text-forest">Click to select radiograph image</p>
                  <p className="text-xs text-text-muted">JPEG, PNG, or WebP up to 20MB</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="input-label">Symptoms or Context (Optional)</label>
            <textarea
              rows={3}
              placeholder="e.g. Cough for 2 weeks, chest tightness, fever..."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
            />
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-forest font-medium">Uploading securely...</span>
                <span className="font-mono text-sage-600 font-bold">{progress}%</span>
              </div>
              <div className="w-full bg-warm-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-sage-600 transition-all duration-200" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-warm-200">
            <button
              type="submit"
              disabled={uploading || !file}
              className="btn-primary text-xs font-semibold py-2 px-5"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Submit X-Ray for Doctor'}</span>
            </button>
          </div>
        </form>

      </div>
    </PatientLayout>
  )
}

