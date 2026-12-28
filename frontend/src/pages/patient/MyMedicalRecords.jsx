import { useEffect, useState } from 'react'
import { FolderOpen, Calendar, Activity, FileText, Heart, Shield } from 'lucide-react'
import PatientLayout from '../../layouts/PatientLayout'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'

export default function MyMedicalRecords() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(user)

  useEffect(() => {
    authApi.me().then((res) => {
      if (res.data?.user) setProfile(res.data.user)
    }).catch(() => {})
  }, [])

  return (
    <PatientLayout title="My Medical & Health Records">
      <div className="p-6 space-y-6 max-w-4xl">

        {/* Overview Banner */}
        <div className="p-5 rounded-2xl bg-white border border-warm-300 shadow-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0">
            <Heart className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-forest">{profile?.name}'s Health Chart</h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Secure patient health records managed under hospital clinical guidelines
            </p>
          </div>
        </div>

        {/* Personal & Clinical Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-sage-600" />
              <span>Demographic & Contact Details</span>
            </h3>

            <div className="space-y-2 text-xs divide-y divide-warm-100">
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Full Name</span>
                <span className="font-semibold text-forest">{profile?.name}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Email</span>
                <span className="font-semibold text-forest">{profile?.email}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Phone Number</span>
                <span className="font-semibold text-forest">{profile?.phone || 'Not provided'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Gender</span>
                <span className="font-semibold text-forest">{profile?.gender || 'Not specified'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Date of Birth</span>
                <span className="font-semibold text-forest">
                  {profile?.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : 'Not provided'}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Residential Address</span>
                <span className="font-semibold text-forest text-right max-w-[200px] truncate">
                  {profile?.address || 'Not provided'}
                </span>
              </div>
            </div>
          </div>

          <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
            <h3 className="font-bold text-forest text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-sage-600" />
              <span>Clinical Profile Summary</span>
            </h3>

            <div className="space-y-2 text-xs divide-y divide-warm-100">
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Patient ID</span>
                <span className="font-mono font-bold text-forest">
                  {profile?.patientProfileId?.patientId || 'PAT-PORTAL'}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Status</span>
                <span className="badge badge-green text-[10px]">
                  {profile?.patientProfileId?.status || 'Active Outpatient'}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Recorded Scans</span>
                <span className="font-mono font-bold text-forest">
                  {profile?.patientProfileId?.scanCount || 0} studies
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-text-muted">Care Unit</span>
                <span className="font-semibold text-forest">Outpatient Pulmonology</span>
              </div>
            </div>

            <div className="p-3 bg-warm-50 rounded-xl text-xs text-text-secondary border border-warm-200 mt-3">
              🔒 Your clinical information is protected under role-based access controls and is only accessible by your assigned medical team.
            </div>
          </div>
        </div>

      </div>
    </PatientLayout>
  )
}

