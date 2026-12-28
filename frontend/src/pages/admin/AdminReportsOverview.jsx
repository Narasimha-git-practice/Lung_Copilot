import { useEffect, useState, useCallback } from 'react'
import { Eye, RefreshCw, AlertCircle } from 'lucide-react'
import { reportsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function AdminReportsOverview() {
  usePageHeader('Reports Overview (Read-Only)', '/admin/dashboard')

  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [selectedReport, setSelectedReport] = useState(null)

  const fetchReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await reportsApi.list({
        limit: 50,
        ...(statusFilter !== 'ALL' && { status: statusFilter }),
      })
      setReports(res.data?.reports || [])
    } catch (err) {
      setReports([])
      setError(err.response?.data?.message || 'Unable to load reports overview.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest">Diagnostic Reports Oversight</h2>
          <p className="text-sm text-text-secondary">
            Read-only visibility across clinician reports. Authoring and signing remain strictly doctor-only.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            className="input min-h-[44px] text-sm w-40"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="FINALIZED">Finalized</option>
          </select>
          <button type="button" onClick={fetchReports} className="btn-secondary min-h-[44px] text-sm px-3.5">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={fetchReports} className="btn-secondary min-h-[38px] text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="card bg-white border border-warm-300 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Authoring Physician</th>
                <th>Status</th>
                <th>Patient Visible</th>
                <th>Created</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-text-muted text-sm">
                    Loading reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-text-muted text-sm">
                    No reports found.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => (
                  <tr key={rep._id}>
                    <td>
                      <p className="font-semibold text-forest text-sm">{rep.patient?.name || '—'}</p>
                      <p className="text-xs font-mono text-text-muted">{rep.patient?.patientId || '—'}</p>
                    </td>
                    <td className="text-sm text-forest">{rep.doctor?.name || '—'}</td>
                    <td>
                      <span className={`badge text-xs ${rep.status === 'FINALIZED' ? 'badge-green' : 'badge-amber'}`}>
                        {rep.status}
                      </span>
                    </td>
                    <td>
                      <span className={`badge text-xs ${rep.patientCanView ? 'badge-blue' : 'badge-gray'}`}>
                        {rep.patientCanView ? 'Released' : 'Private'}
                      </span>
                    </td>
                    <td className="text-xs text-text-secondary font-mono">
                      {new Date(rep.createdAt).toLocaleDateString()}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReport(rep)}
                        className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AccessibleModal
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Report Oversight Summary"
        subtitle={
          selectedReport
            ? `${selectedReport.patient?.name} (${selectedReport.patient?.patientId}) · ${selectedReport.status}`
            : ''
        }
        footer={
          <button type="button" onClick={() => setSelectedReport(null)} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {selectedReport && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-text-secondary">
              Author: <strong className="text-forest">{selectedReport.doctor?.name}</strong>
            </p>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Impression</h4>
              <p className="p-3 rounded-xl bg-sage-50 border border-sage-200 text-forest">
                {selectedReport.impression || 'Draft in progress'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-forest mb-1">Findings</h4>
              <p className="p-3 rounded-xl bg-warm-50 border border-warm-200 text-text-secondary">
                {selectedReport.clinicalFindings || '—'}
              </p>
            </div>
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
