import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Activity, ScanLine, FileText, Upload, Stethoscope, Eye } from 'lucide-react'
import { scansApi, reportsApi } from '../../services/api'

export default function PatientChartOverview() {
  const { patient } = useOutletContext()
  const [recentScans, setRecentScans] = useState([])
  const [recentReports, setRecentReports] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!patient?._id) return
    const controller = new AbortController()
    setRecentScans([])
    setRecentReports([])
    setLoading(true)

    Promise.all([
      scansApi.list({ patientId: patient._id, limit: 3 }, { signal: controller.signal }),
      reportsApi.list({ patientId: patient._id, limit: 3 }, { signal: controller.signal }),
    ])
      .then(([sRes, rRes]) => {
        if (controller.signal.aborted) return
        setRecentScans(sRes.data?.scans || [])
        setRecentReports(rRes.data?.reports || [])
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [patient?._id])

  const base = `/doctor/patients/${patient._id}`

  return (
    <div className="p-4 sm:p-6 max-w-6xl space-y-6 animate-fade-in">
      {/* Quick Clinical Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-4 bg-white border border-warm-300">
          <p className="text-xs font-semibold text-text-secondary">Contact Information</p>
          <p className="text-sm font-semibold text-forest mt-1.5">{patient.contact?.phone || 'No phone listed'}</p>
          <p className="text-xs text-text-secondary mt-0.5 break-all">{patient.contact?.email || 'No email listed'}</p>
        </div>

        <div className="card p-4 bg-white border border-warm-300">
          <p className="text-xs font-semibold text-text-secondary">Smoking History</p>
          <p className="text-sm font-bold text-forest mt-1.5">{patient.smokingStatus || 'Never'}</p>
          <p className="text-xs text-text-secondary mt-0.5">Recorded pulmonary risk factor</p>
        </div>

        <div className="card p-4 bg-white border border-warm-300">
          <p className="text-xs font-semibold text-text-secondary">Attending Physician</p>
          <p className="text-sm font-bold text-forest mt-1.5 flex items-center gap-1.5">
            <Stethoscope className="w-4 h-4 text-sage-600" />
            <span>{patient.assignedDoctor?.name || 'Consultation access only'}</span>
          </p>
          <p className="text-xs text-text-secondary mt-0.5">
            {patient.assignedDoctor?.department || 'Authorized via examination request'}
          </p>
        </div>
      </div>

      {/* Symptoms & Notes */}
      <div className="card p-5 bg-white border border-warm-300 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-forest flex items-center gap-2">
            <Activity className="w-4 h-4 text-sage-600" />
            <span>Clinical Profile</span>
          </h3>
          <Link to={`${base}/records`} className="btn-secondary btn-sm min-h-[38px] text-xs">
            Edit Medical Records
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold text-text-secondary mb-1.5">Symptoms</p>
            {patient.symptoms?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {patient.symptoms.map((s, idx) => (
                  <span key={idx} className="badge badge-sage text-xs">{s}</span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted">No symptoms documented.</p>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-text-secondary mb-1.5">Medical History</p>
            {patient.medicalHistory?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {patient.medicalHistory.map((h, idx) => (
                  <span key={idx} className="badge badge-gray text-xs">{h}</span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted">No chronic conditions listed.</p>
            )}
          </div>
        </div>

        {patient.notes && (
          <div className="p-3.5 rounded-xl bg-warm-50 border border-warm-200 text-sm text-forest leading-relaxed">
            {patient.notes}
          </div>
        )}
      </div>

      {/* Recent Scans & Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 bg-white border border-warm-300 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-forest flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-sage-600" />
              <span>Radiograph Studies</span>
            </h3>
            <Link to={`${base}/scans/new`} className="btn-primary btn-sm min-h-[36px] text-xs">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload X-ray</span>
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-text-muted py-4">Loading studies...</p>
          ) : recentScans.length === 0 ? (
            <p className="text-sm text-text-muted py-4">No chest X-rays uploaded for this patient yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentScans.map((scan) => (
                <div
                  key={scan._id}
                  className="p-3 rounded-xl border border-warm-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-forest truncate">{scan.originalFilename}</p>
                    <p className="text-xs text-text-secondary">
                      {new Date(scan.createdAt).toLocaleDateString()} · {scan.status}
                    </p>
                  </div>
                  <Link
                    to={`${base}/scans/${scan._id}`}
                    className="btn-outline btn-sm min-h-[36px] text-xs flex-shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Review scan</span>
                  </Link>
                </div>
              ))}
              <Link to={`${base}/scans`} className="block text-xs font-semibold text-sage-600 hover:text-sage-700 pt-1">
                View all scans for {patient.name} →
              </Link>
            </div>
          )}
        </div>

        <div className="card p-5 bg-white border border-warm-300 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-forest flex items-center gap-2">
              <FileText className="w-4 h-4 text-sage-600" />
              <span>Diagnostic Reports</span>
            </h3>
            <Link to={`${base}/reports/new`} className="btn-secondary btn-sm min-h-[36px] text-xs">
              <span>New Report</span>
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-text-muted py-4">Loading reports...</p>
          ) : recentReports.length === 0 ? (
            <p className="text-sm text-text-muted py-4">No diagnostic reports drafted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentReports.map((rep) => (
                <div
                  key={rep._id}
                  className="p-3 rounded-xl border border-warm-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-forest truncate">
                      {rep.impression || 'Draft report in progress'}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {rep.status} · {rep.patientCanView ? 'Shared with patient' : 'Private to chart'}
                    </p>
                  </div>
                  <Link
                    to={`${base}/reports`}
                    className="btn-outline btn-sm min-h-[36px] text-xs flex-shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
