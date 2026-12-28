import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  Upload, AlertCircle, CheckCircle, Search, Stethoscope, Info,
} from 'lucide-react'
import { scansApi, patientsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function DoctorUploadXray() {
  const navigate = useNavigate()
  const params = useParams()
  const [searchParams] = useSearchParams()
  const outletCtx = useOutletContext() || {}
  const boundPatient = outletCtx.patient || null
  const routePatientId = boundPatient?._id || params.patientId || searchParams.get('patientId') || ''

  const [selectedPatient, setSelectedPatient] = useState(boundPatient || null)
  const [patientSearch, setPatientSearch] = useState('')
  const [patientOptions, setPatientOptions] = useState([])
  const [searchingPatients, setSearchingPatients] = useState(false)
  const [patientLookupError, setPatientLookupError] = useState('')

  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const previewRef = useRef(null)

  usePageHeader(
    boundPatient ? `Upload X-ray · ${boundPatient.name}` : 'Upload Chest X-ray',
    boundPatient ? `/doctor/patients/${boundPatient._id}/scans` : '/doctor/scan-history'
  )

  const revokePreview = useCallback(() => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
      previewRef.current = null
    }
  }, [])

  // Reset form state synchronously when route patient context changes
  useEffect(() => {
    revokePreview()
    setFile(null)
    setPreviewUrl(null)
    setClinicalNotes('')
    setError('')
    setSuccess('')

    if (boundPatient) {
      setSelectedPatient(boundPatient)
      return undefined
    }

    setSelectedPatient(null)
    if (!routePatientId) return undefined

    const controller = new AbortController()
    patientsApi
      .get(routePatientId, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted && res.data?.patient) {
          setSelectedPatient(res.data.patient)
        }
      })
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setPatientLookupError(
            err.response?.data?.error?.message || 'Unable to verify preselected patient.'
          )
        }
      })

    return () => controller.abort()
  }, [boundPatient, routePatientId, revokePreview])

  // Cleanup preview ObjectURL on unmount
  useEffect(() => () => revokePreview(), [revokePreview])

  // Server-side debounced patient picker (no default patients[0])
  useEffect(() => {
    if (boundPatient) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearchingPatients(true)
      setPatientLookupError('')
      try {
        const res = await patientsApi.list(
          {
            limit: 20,
            ...(patientSearch.trim() && { search: patientSearch.trim() }),
          },
          { signal: controller.signal }
        )
        if (!controller.signal.aborted) {
          setPatientOptions(res.data?.patients || [])
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setPatientOptions([])
          setPatientLookupError('Unable to load authorized patients.')
        }
      } finally {
        if (!controller.signal.aborted) setSearchingPatients(false)
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [boundPatient, patientSearch])

  const hasUnsavedDraft = Boolean(file || clinicalNotes.trim())

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (hasUnsavedDraft && !uploading && !success) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [hasUnsavedDraft, uploading, success])

  const handleCancel = () => {
    if (hasUnsavedDraft && !window.confirm('Discard your unsaved radiograph upload draft?')) {
      return
    }
    navigate(selectedPatient ? `/doctor/patients/${selectedPatient._id}/scans` : '/doctor/my-patients')
  }

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/dicom']
    const isDicom = selected.type === 'application/dicom' || selected.name.toLowerCase().endsWith('.dcm')
    if (!allowed.includes(selected.type) && !isDicom) {
      setError('Unsupported format. Allowed: JPEG, PNG, WebP, or DICOM (.dcm).')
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
      const objUrl = URL.createObjectURL(selected)
      previewRef.current = objUrl
      setPreviewUrl(objUrl)
    } else {
      setPreviewUrl(null)
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    setError('')
    if (!selectedPatient?._id) {
      setError('Please select and confirm an authorized patient before uploading.')
      return
    }
    if (!file) {
      setError('Please choose a chest X-ray file.')
      return
    }

    setUploading(true)
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('patientId', selectedPatient._id)
      formData.append('clinicalNotes', clinicalNotes.trim())

      const res = await scansApi.upload(formData, (event) => {
        if (event.total) {
          setProgress(Math.round((event.loaded * 100) / event.total))
        }
      })

      if (res.data?.scan?._id) {
        setSuccess('Radiograph saved to GridFS.')
        const createdScanId = res.data.scan._id
        navigate(`/doctor/patients/${selectedPatient._id}/scans/${createdScanId}`, { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Upload failed. Please verify the file and try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl space-y-5 animate-fade-in">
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

      <form onSubmit={handleUpload} className="card p-5 sm:p-6 bg-white border border-warm-300 shadow-card space-y-5">
        {/* Patient Target Selection (explicit only, zero implicit default) */}
        {boundPatient ? (
          <div className="p-3.5 rounded-xl bg-sage-50 border border-sage-200 flex items-center gap-3">
            <Stethoscope className="w-5 h-5 text-sage-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-forest">
                Target Patient: {boundPatient.name} <span className="font-mono">({boundPatient.patientId})</span>
              </p>
              <p className="text-xs text-text-secondary">
                {boundPatient.age} yrs · {boundPatient.gender} · {boundPatient.status}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <label className="input-label">Select Patient Record *</label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                placeholder="Search authorized patient by name or PAT ID..."
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                className="input pl-9 text-sm min-h-[44px]"
              />
            </div>

            {patientLookupError && (
              <p className="text-xs text-rose-700">{patientLookupError}</p>
            )}

            <select
              value={selectedPatient?._id || ''}
              onChange={(e) => {
                const match = patientOptions.find((p) => p._id === e.target.value)
                setSelectedPatient(match || null)
              }}
              required
              className="input min-h-[44px] text-sm"
            >
              <option value="">
                {searchingPatients ? 'Searching authorized patients...' : '-- Choose an authorized patient --'}
              </option>
              {selectedPatient && !patientOptions.some((p) => p._id === selectedPatient._id) && (
                <option value={selectedPatient._id}>
                  {selectedPatient.name} ({selectedPatient.patientId}) — {selectedPatient.age}y/{selectedPatient.gender}
                </option>
              )}
              {patientOptions.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientId}) — {p.age}y/{p.gender} [{p.status}]
                </option>
              ))}
            </select>
          </div>
        )}

        {/* File Picker */}
        <div>
          <label className="input-label">Chest X-ray File *</label>
          <div className="border-2 border-dashed border-warm-300 rounded-2xl p-6 text-center hover:border-sage-400 transition-colors bg-warm-50/50">
            {file ? (
              <div className="space-y-3">
                {previewUrl ? (
                  <div className="max-h-64 mx-auto rounded-xl overflow-hidden border border-warm-300 flex items-center justify-center bg-black/90 p-2">
                    <img src={previewUrl} alt="Selected radiograph preview" className="max-h-56 object-contain" />
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-warm-100 border border-warm-300 text-xs text-forest flex items-center justify-center gap-2">
                    <Info className="w-4 h-4 text-sage-600" />
                    <span>DICOM file ready to upload (browser pixel preview is not rendered for .dcm files).</span>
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
                <p className="text-sm font-bold text-forest">Select radiograph image</p>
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
          <label className="input-label">Clinical Indication / Notes (Optional)</label>
          <textarea
            rows={3}
            placeholder="Symptoms, indication, or exam context..."
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
          />
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-forest font-medium">Uploading to GridFS...</span>
              <span className="font-mono text-sage-600 font-bold">{progress}%</span>
            </div>
            <div className="w-full bg-warm-200 h-2 rounded-full overflow-hidden">
              <div className="h-full bg-sage-600 transition-all duration-200" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-warm-200">
          <button type="button" onClick={handleCancel} className="btn-secondary min-h-[44px] text-sm">
            Cancel
          </button>
          <button
            type="submit"
            disabled={uploading || !file || !selectedPatient?._id}
            className="btn-primary min-h-[44px] text-sm font-semibold px-5"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Upload X-ray'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
