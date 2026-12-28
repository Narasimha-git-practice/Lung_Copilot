import { useEffect, useState, useCallback } from 'react'
import { Search, Eye, RefreshCw, AlertCircle } from 'lucide-react'
import { patientsApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'
import AccessibleModal from '../../components/common/AccessibleModal'

export default function ManagePatients() {
  usePageHeader('Manage Patients (Oversight)', '/admin/dashboard')

  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedPatient, setSelectedPatient] = useState(null)

  const fetchPatients = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await patientsApi.list({
        search: search.trim() || undefined,
        status: statusFilter === 'All' ? undefined : statusFilter,
        limit: 50,
      })
      if (res.data?.success) {
        setPatients(res.data.patients || [])
      }
    } catch (err) {
      setPatients([])
      setError(err.response?.data?.message || 'Unable to load patient records.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter])

  useEffect(() => {
    const t = setTimeout(() => fetchPatients(), 250)
    return () => clearTimeout(t)
  }, [fetchPatients])

  return (
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px] max-w-xl">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search by name or patient ID..."
              className="input pl-9 pr-4 py-2 text-sm min-h-[44px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input min-h-[44px] text-sm w-40"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Outpatient">Outpatient</option>
            <option value="Admitted">Admitted</option>
            <option value="Critical">Critical</option>
            <option value="Discharged">Discharged</option>
          </select>
        </div>

        <button type="button" onClick={fetchPatients} className="btn-secondary min-h-[44px] text-sm px-3.5">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={fetchPatients} className="btn-secondary min-h-[38px] text-xs">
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
                <th>Age / Gender</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Assigned Physician</th>
                <th>Scans</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-text-muted text-sm">
                    Loading patient registry...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-text-muted text-sm">
                    No patient records found.
                  </td>
                </tr>
              ) : (
                patients.map((patient) => (
                  <tr key={patient._id}>
                    <td>
                      <p className="font-semibold text-forest text-sm">{patient.name}</p>
                      <span className="font-mono text-xs text-text-muted">{patient.patientId}</span>
                    </td>
                    <td className="text-sm text-forest">
                      {patient.age} yrs · {patient.gender}
                    </td>
                    <td>
                      <p className="text-xs text-forest">{patient.contact?.phone || '—'}</p>
                      <p className="text-xs text-text-muted">{patient.contact?.email || '—'}</p>
                    </td>
                    <td>
                      <span
                        className={`badge text-xs ${
                          patient.status === 'Critical'
                            ? 'badge-red'
                            : patient.status === 'Admitted'
                              ? 'badge-amber'
                              : patient.status === 'Discharged'
                                ? 'badge-gray'
                                : 'badge-green'
                        }`}
                      >
                        {patient.status}
                      </span>
                    </td>
                    <td className="text-sm text-forest">{patient.assignedDoctor?.name || 'Unassigned'}</td>
                    <td className="font-mono text-sm text-forest font-bold">
                      {patient.realScanCount ?? patient.scanCount ?? 0}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(patient)}
                        className="btn-sm btn-outline min-h-[38px] text-xs px-3"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Summary</span>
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
        isOpen={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        title={selectedPatient?.name || 'Patient Summary'}
        subtitle={selectedPatient?.patientId}
        footer={
          <button type="button" onClick={() => setSelectedPatient(null)} className="btn-primary min-h-[44px] text-sm">
            Close
          </button>
        }
      >
        {selectedPatient && (
          <div className="space-y-3 text-sm">
            <div className="p-3 bg-warm-50 rounded-xl border border-warm-200 grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-text-muted">Status:</span> <strong>{selectedPatient.status}</strong></div>
              <div><span className="text-text-muted">Assigned:</span> <strong>{selectedPatient.assignedDoctor?.name || 'Unassigned'}</strong></div>
              <div><span className="text-text-muted">Age/Gender:</span> <strong>{selectedPatient.age}y / {selectedPatient.gender}</strong></div>
              <div><span className="text-text-muted">Scans:</span> <strong>{selectedPatient.realScanCount ?? selectedPatient.scanCount ?? 0}</strong></div>
            </div>
            <p className="text-xs text-text-secondary">
              Admin oversight is read-only for clinical records. Doctors author notes and diagnostic reports inside the physician workspace.
            </p>
          </div>
        )}
      </AccessibleModal>
    </div>
  )
}
