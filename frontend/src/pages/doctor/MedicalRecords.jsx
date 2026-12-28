import { useEffect, useState } from 'react'
import {
  Activity, Search, Filter, RefreshCw, FileText,
  User, Calendar, Clock, Stethoscope, ChevronRight,
} from 'lucide-react'
import DoctorLayout from '../../layouts/DoctorLayout'
import { patientsApi } from '../../services/api'

export default function MedicalRecords() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    patientsApi.list({ limit: 50 }).then((res) => {
      if (res.data?.patients) {
        setPatients(res.data.patients)
        if (res.data.patients.length > 0) {
          setSelectedPatient(res.data.patients[0])
        }
      }
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const filteredPatients = patients.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.patientId.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <DoctorLayout title="Clinical Medical Records & Patient Charts">
      <div className="flex h-full overflow-hidden">

        {/* Left Patient List */}
        <div className="w-80 border-r border-warm-300 bg-white flex flex-col">
          <div className="p-4 border-b border-warm-200 space-y-2">
            <h3 className="font-bold text-forest text-sm">Assigned Patients</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-text-muted" />
              <input
                type="text"
                placeholder="Search patient..."
                className="pl-8 pr-3 py-1.5 text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-warm-100">
            {filteredPatients.map((p) => (
              <button
                key={p._id}
                onClick={() => setSelectedPatient(p)}
                className={`w-full p-3 text-left hover:bg-warm-50 transition-colors flex items-center justify-between ${
                  selectedPatient?._id === p._id ? 'bg-sage-50/60 border-l-4 border-sage-600' : ''
                }`}
              >
                <div>
                  <p className="font-bold text-forest text-xs">{p.name}</p>
                  <p className="text-[11px] text-text-muted font-mono">{p.patientId} · {p.age}y/{p.gender}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-text-muted" />
              </button>
            ))}
          </div>
        </div>

        {/* Right Detail Pane */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {selectedPatient ? (
            <div className="space-y-6 animate-fade-in max-w-4xl">

              {/* Patient Banner */}
              <div className="p-5 rounded-2xl bg-white border border-warm-300 shadow-card flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center font-bold text-forest text-base">
                    {selectedPatient.name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-forest">{selectedPatient.name}</h2>
                    <p className="text-xs text-text-secondary mt-0.5 font-mono">
                      {selectedPatient.patientId} · {selectedPatient.age} years old · {selectedPatient.gender} · {selectedPatient.status}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`badge ${
                      selectedPatient.status === 'Critical'
                        ? 'badge-red'
                        : selectedPatient.status === 'Admitted'
                        ? 'badge-amber'
                        : 'badge-green'
                    } text-xs`}
                  >
                    {selectedPatient.status}
                  </span>
                </div>
              </div>

              {/* Clinical Overview Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="card p-4 bg-white border border-warm-300">
                  <span className="text-xs font-semibold text-text-muted uppercase">Contact Info</span>
                  <p className="text-xs text-forest font-medium mt-2">{selectedPatient.contact?.phone || 'No phone'}</p>
                  <p className="text-xs text-text-secondary mt-0.5">{selectedPatient.contact?.email || 'No email'}</p>
                </div>

                <div className="card p-4 bg-white border border-warm-300">
                  <span className="text-xs font-semibold text-text-muted uppercase">Smoking Profile</span>
                  <p className="text-xs text-forest font-bold mt-2">{selectedPatient.smokingStatus || 'Never'}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">Risk assessment parameter</p>
                </div>

                <div className="card p-4 bg-white border border-warm-300">
                  <span className="text-xs font-semibold text-text-muted uppercase">Chest Radiographs</span>
                  <p className="text-xs text-forest font-bold mt-2">{selectedPatient.scanCount || 0} studies</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">Stored in GridFS</p>
                </div>
              </div>

              {/* Symptoms & History */}
              <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-4">
                <h3 className="font-bold text-forest text-sm">Presenting Symptoms</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedPatient.symptoms?.length > 0 ? (
                    selectedPatient.symptoms.map((s, idx) => (
                      <span key={idx} className="badge badge-sage text-xs py-1 px-3">
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-text-muted">No symptoms documented</span>
                  )}
                </div>

                <h3 className="font-bold text-forest text-sm pt-2">Medical History & Chronic Conditions</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedPatient.medicalHistory?.length > 0 ? (
                    selectedPatient.medicalHistory.map((h, idx) => (
                      <span key={idx} className="badge badge-gray text-xs py-1 px-3">
                        {h}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-text-muted">No chronic conditions listed</span>
                  )}
                </div>

                {selectedPatient.notes && (
                  <div className="pt-2">
                    <h3 className="font-bold text-forest text-sm mb-1.5">Attending Physician Notes</h3>
                    <div className="p-3 bg-warm-50 rounded-xl text-xs text-text-secondary border border-warm-200 leading-relaxed">
                      {selectedPatient.notes}
                    </div>
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="card p-12 text-center text-text-muted text-xs bg-white border border-warm-300">
              Select a patient from the list to inspect their clinical record.
            </div>
          )}
        </div>

      </div>
    </DoctorLayout>
  )
}

