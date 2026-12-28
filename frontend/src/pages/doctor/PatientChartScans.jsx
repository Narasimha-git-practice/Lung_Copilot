import { useEffect, useState, useCallback } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ScanLine, Upload, Eye, RefreshCw, AlertCircle, Trash2 } from 'lucide-react'
import { scansApi } from '../../services/api'

export default function PatientChartScans() {
  const { patient } = useOutletContext()
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchScans = useCallback(async (signal) => {
    if (!patient?._id) return
    setLoading(true)
    setError('')
    setScans([])
    try {
      const res = await scansApi.list({ patientId: patient._id, limit: 50 }, { signal })
      if (signal?.aborted) return
      setScans(res.data?.scans || [])
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return
      setError(err.response?.data?.error?.message || 'Unable to load scans for this patient.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [patient?._id])

  useEffect(() => {
    const controller = new AbortController()
    fetchScans(controller.signal)
    return () => controller.abort()
  }, [fetchScans])

  const handleDelete = async (scanId) => {
    if (!window.confirm('Delete this radiograph permanently?')) return
    try {
      await scansApi.delete(scanId)
      fetchScans()
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to delete study.')
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-forest">Radiograph Studies</h3>
          <p className="text-xs text-text-secondary">Studies linked to {patient.name} ({patient.patientId})</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchScans()} className="btn-secondary min-h-[40px] btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link to={`/doctor/patients/${patient._id}/scans/new`} className="btn-primary min-h-[40px] btn-sm">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload X-ray</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-text-muted bg-white border border-warm-300">
          Loading studies...
        </div>
      ) : scans.length === 0 ? (
        <div className="card p-10 text-center space-y-3 bg-white border border-warm-300">
          <p className="text-sm font-semibold text-forest">No radiographs uploaded for this patient</p>
          <Link to={`/doctor/patients/${patient._id}/scans/new`} className="btn-primary min-h-[44px] inline-flex text-xs">
            <Upload className="w-4 h-4" />
            <span>Upload First X-ray</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {scans.map((scan) => (
            <div
              key={scan._id}
              className="card p-4 bg-white border border-warm-300 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-sage-100 text-sage-600 flex items-center justify-center flex-shrink-0">
                  <ScanLine className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-forest truncate">{scan.originalFilename}</p>
                  <p className="text-xs text-text-secondary">
                    Uploaded {new Date(scan.createdAt).toLocaleString()} · Upload: {scan.status} · Review: {scan.reviewStatus || 'unreviewed'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/doctor/patients/${patient._id}/scans/${scan._id}`}
                  className="btn-primary min-h-[40px] btn-sm text-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Review scan</span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(scan._id)}
                  className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-text-muted hover:text-rose-600 hover:bg-rose-50"
                  aria-label="Delete radiograph"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
