import { useEffect, useState } from 'react'
import { Activity, Heart, Shield } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'
import { usePageHeader } from '../../components/common/PageHeaderContext'

export default function MyMedicalRecords() {
  usePageHeader('My Medical Records', '/patient/home')
  const { user } = useAuth()
  const [profile, setProfile] = useState(user)

  useEffect(() => {
    const controller = new AbortController()
    authApi
      .me()
      .then((res) => {
        if (!controller.signal.aborted && res.data?.user) {
          setProfile(res.data.user)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-4xl animate-fade-in">
      <div className="card p-5 bg-white border border-warm-300 shadow-card flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 flex-shrink-0">
          <Heart className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-forest">{profile?.name || 'Patient'}&apos;s Health Chart</h2>
          <p className="text-sm text-text-secondary mt-0.5">
            Your demographic and chart summary
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
          <h3 className="font-bold text-forest text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-sage-600" />
            <span>Personal & Contact Details</span>
          </h3>
          <div className="space-y-2 text-sm divide-y divide-warm-100">
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Full Name</span>
              <span className="font-semibold text-forest">{profile?.name || '—'}</span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Email</span>
              <span className="font-semibold text-forest break-all">{profile?.email || '—'}</span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Phone</span>
              <span className="font-semibold text-forest">{profile?.phone || 'Not provided'}</span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Gender</span>
              <span className="font-semibold text-forest">{profile?.gender || 'Not specified'}</span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Date of Birth</span>
              <span className="font-semibold text-forest">
                {profile?.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : 'Not provided'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Address</span>
              <span className="font-semibold text-forest text-right">{profile?.address || 'Not provided'}</span>
            </div>
          </div>
        </div>

        <div className="card p-5 bg-white border border-warm-300 shadow-card space-y-3">
          <h3 className="font-bold text-forest text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-sage-600" />
            <span>Chart Identifiers</span>
          </h3>
          <div className="space-y-2 text-sm divide-y divide-warm-100">
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Chart ID</span>
              <span className="font-mono font-bold text-forest">
                {profile?.patientProfileId?.patientId || 'Unlinked'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Status</span>
              <span className="badge badge-green text-xs">
                {profile?.patientProfileId?.status || 'Outpatient'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 gap-2">
              <span className="text-text-muted">Recorded Scans</span>
              <span className="font-mono font-bold text-forest">
                {profile?.patientProfileId?.scanCount ?? 0}
              </span>
            </div>
          </div>
          <p className="p-3 bg-warm-50 rounded-xl text-xs text-text-secondary border border-warm-200">
            Only you and physicians authorized via your care assignment or accepted consultation requests can access your medical records.
          </p>
        </div>
      </div>
    </div>
  )
}
