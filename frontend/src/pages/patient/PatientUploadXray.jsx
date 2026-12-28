import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Upload, AlertCircle, CheckCircle, Info, Link as LinkIcon } from 'lucide-react'
import { scansApi, examinationRequestsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function PatientUploadXray() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedRequestId = searchParams.get('requestId') || ''

  usePageHeader('Upload Chest X-ray', '/patient/home')

  const [mode, setMode] = useState('new') // 'new' | 'attach'
  const [acceptedRequests, setAcceptedRequests] = useState([])
  const [existingScans, setExistingScans] = useState([])
  const [selectedRequestId, setSelectedRequestId] = useState(preselectedRequestId)
  const [selectedExistingScanId, setSelectedExistingScanId] = useState('')

  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const previewRef = useRef(null)

  const revokePreview = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
      previewRef.current = null
    }
  }

  useEffect(() => () => revokePreview(), [])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      examinationRequestsApi.list({ status: 'ACCEPTED', limit: 50 }, { signal: controller.signal }),
      scansApi.list({ limit: 50 }, { signal: controller.signal }),
    ])
      .then(([reqRes, scanRes]) => {
        if (controller.signal.aborted) return
        const reqs = reqRes.data?.requests || []
        setAcceptedRequests(reqs)
        if (preselectedRequestId && reqs.some((r) => r._id === preselectedRequestId)) {
          setSelectedRequestId(preselectedRequestId)
        }
        setExistingScans(scanRes.data?.scans || [])
      })
      .catch(() => {})

    return () => controller.abort()
  }, [preselectedRequestId])

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/dicom']
    const isDicom = selected.type === 'application/dicom' || selected.name.toLowerCase().endsWith('.dcm')
    if (!allowed.includes(selected.type) && !isDicom) {
      setError('Unsupported format. Please select a JPEG, PNG, WebP, or DICOM (.dcm) file.')
      return
    }
    if (selected.size > 20 * 1024 * 1024) {
      setError('File size exceeds the 20 MB limit.')
      return
    }

    revokePreview()
    setError('')
    setFile(selected)
    if (!isDicom) {
      const url = URL.createObjectURL(selected)
      previewRef.current = url
      setPreviewUrl(url)
    } else {
      setPreviewUrl(null)
    }
  }

  const handleUploadNew = async (e) => {
    e.preventDefault()
    if (!file) {
      setError('Please select a chest X-ray file.')
      return
    }

    setUploading(true)
    setError('')
    setSuccess('')
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('clinicalNotes', clinicalNotes.trim())
      if (selectedRequestId) {
        formData.append('requestId', selectedRequestId)
      }

      const res = await scansApi.upload(formData, (event) => {
        if (event.total) setProgress(Math.round((event.loaded * 100) / event.total))
      })

      if (res.data?.scan?._id) {
        setSuccess('Chest X-ray uploaded securely.')
        navigate(`/patient/scans/${res.data.scan._id}`, { replace: true })
      }
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Upload failed. Please verify the file and try again.'
      )
    } finally {
      setUploading(false)
    }
  }

  const handleAttachExisting = async (e) => {
    e.preventDefault()
    if (!selectedRequestId) {
      setError('Please select an accepted doctor consultation.')
      return
    }
    if (!selectedExistingScanId) {
      setError('Please choose one of your uploaded chest X-rays to share.')
      return
    }

    setUploading(true)
    setError('')
    setSuccess('')
    try {
      await examinationRequestsApi.attachScan(selectedRequestId, selectedExistingScanId)
      setSuccess('Existing chest X-ray attached to your accepted consultation.')
      navigate(`/patient/scans/${selectedExistingScanId}`, { replace: true })
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Unable to share existing study.'
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-2xl space-y-5 animate-fade-in">
      {/* Destination Selector: Standalone Private vs Accepted Consultation */}
      <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
        <div>
          <h2 className="text-base font-bold text-forest">Upload or Share Chest X-ray</h2>
          <p className="text-sm text-text-secondary mt-0.5">
            Upload a radiograph privately to your personal chart, or share it with a physician who accepted your consultation.
          </p>
        </div>

        <div>
          <label className="input-label">Consultation Destination</label>
          <select
            value={selectedRequestId}
            onChange={(e) => setSelectedRequestId(e.target.value)}
            className="input min-h-[44px] text-sm"
          >
            <option value="">Keep Private in My Records (No doctor selected)</option>
            {acceptedRequests.map((req) => (
              <option key={req._id} value={req._id}>
                Share with Dr. {req.doctor?.name} ({req.doctor?.department || 'Pulmonology'}) — Accepted {new Date(req.respondedAt || req.createdAt).toLocaleDateString()}
              </option>
            ))}
          </select>
          {acceptedRequests.length === 0 && (
            <p className="text-xs text-text-secondary mt-1.5">
              You have no accepted doctor consultations yet. Your upload will be saved privately until a doctor accepts your request.
            </p>
          )}
        </div>

        {selectedRequestId && existingScans.length > 0 && (
          <div className="flex gap-2 p-1 rounded-xl bg-warm-100 border border-warm-200">
            <button
              type="button"
              onClick={() => {
                setMode('new')
                setError('')
              }}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold ${
                mode === 'new' ? 'bg-sage-600 text-white' : 'text-text-secondary'
              }`}
            >
              Upload New X-ray
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('attach')
                setError('')
              }}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold ${
                mode === 'attach' ? 'bg-sage-600 text-white' : 'text-text-secondary'
              }`}
            >
              Attach Existing X-ray ({existingScans.length})
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3 bg-pale-green border border-sage-200 text-forest text-sm rounded-xl flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-sage-600 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {mode === 'attach' && selectedRequestId ? (
        <form onSubmit={handleAttachExisting} className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-4">
          <div>
            <label className="input-label">Choose one of your existing X-rays *</label>
            <select
              value={selectedExistingScanId}
              onChange={(e) => setSelectedExistingScanId(e.target.value)}
              required
              className="input min-h-[44px] text-sm"
            >
              <option value="">-- Select Study --</option>
              {existingScans.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.originalFilename} ({new Date(s.createdAt).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={uploading || !selectedExistingScanId} className="btn-primary min-h-[44px] text-sm px-5">
              <LinkIcon className="w-4 h-4" />
              <span>{uploading ? 'Sharing...' : 'Attach Existing X-ray'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleUploadNew} className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-4">
          <div>
            <label className="input-label">Select Chest X-ray File *</label>
            <div className="border-2 border-dashed border-warm-300 rounded-2xl p-6 text-center hover:border-sage-400 transition-colors bg-warm-50/50">
              {file ? (
                <div className="space-y-3">
                  {previewUrl ? (
                    <div className="max-h-64 mx-auto rounded-xl overflow-hidden border border-warm-300 flex items-center justify-center bg-black/90 p-2">
                      <img src={previewUrl} alt="X-ray Preview" className="max-h-56 object-contain" />
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-warm-100 border border-warm-300 text-xs text-forest flex items-center justify-center gap-2">
                      <Info className="w-4 h-4 text-sage-600" />
                      <span>DICOM file selected (preview unavailable until rendered).</span>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-3">
                    <span className="text-xs font-mono text-forest">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        revokePreview()
                        setFile(null)
                        setPreviewUrl(null)
                      }}
                      className="text-xs text-rose-600 font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="cursor-pointer block space-y-2 py-2">
                  <div className="w-12 h-12 rounded-2xl bg-sage-100 flex items-center justify-center text-sage-600 mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-forest">Click to select chest X-ray image</p>
                  <p className="text-xs text-text-muted">JPEG, PNG, WebP, or DICOM (.dcm) up to 20 MB</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.dcm,application/dicom"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="input-label">Symptoms or Notes (Optional)</label>
            <textarea
              rows={3}
              placeholder="e.g. Persistent cough for 2 weeks..."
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
              className="btn-primary min-h-[44px] text-sm font-semibold px-5"
            >
              <Upload className="w-4 h-4" />
              <span>
                {uploading
                  ? 'Uploading...'
                  : selectedRequestId
                    ? 'Upload & Share with Doctor'
                    : 'Upload Privately'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
