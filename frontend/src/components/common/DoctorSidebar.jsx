import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, ScanLine, FileText,
  MessageSquare, LogOut, Settings, ChevronRight, Bell,
  ClipboardList, Brain, Stethoscope, Activity, Upload,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const NAV_SECTIONS = [
  {
    label: 'Clinical Practice',
    items: [
      { to: '/doctor/dashboard', label: 'Doctor Dashboard', icon: LayoutDashboard },
      { to: '/doctor/my-patients', label: 'My Patients', icon: Users },
      { to: '/doctor/patient-requests', label: 'Patient Requests', icon: ClipboardList },
    ],
  },
  {
    label: 'Diagnostics',
    items: [
      { to: '/doctor/upload-xray', label: 'Upload X-Ray', icon: Upload },
      { to: '/doctor/scan-history', label: 'Scan History', icon: ScanLine },
      { to: '/doctor/medical-records', label: 'Medical Records', icon: Activity },
      { to: '/doctor/reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    label: 'AI & Tools',
    items: [
      { to: '/doctor/ai-assistant', label: 'AI Assistant / VQA', icon: Brain },
      { to: '/doctor/notifications', label: 'Notifications', icon: Bell },
      { to: '/doctor/settings', label: 'Settings', icon: Settings },
    ],
  },
]

export default function DoctorSidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="w-64 flex-shrink-0 flex flex-col bg-white" style={{ borderRight: '1px solid var(--color-border)' }}>
      {/* Branding */}
      <div className="px-5 py-5" style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: 'var(--color-primary)', color: '#FFFFFF', boxShadow: '0 2px 8px rgba(77,124,91,0.25)' }}>
            <Stethoscope className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-base font-bold text-forest leading-tight">Lung Copilot</p>
            <p className="text-[11px] font-medium text-text-secondary mt-0.5">Clinical Decision Support</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV_SECTIONS.map(({ label, items }) => (
          <div key={label}>
            <p className="section-title px-3 mb-2">{label}</p>
            <div className="space-y-1">
              {items.map(({ to, label: lbl, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `nav-item group${isActive ? ' active' : ''}`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0 text-text-secondary group-[.active]:text-sage-600" />
                  <span className="flex-1">{lbl}</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-70 group-[.active]:opacity-90 transition-opacity text-sage-600" />
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* User info */}
      <div className="px-4 py-4 bg-warm-50" style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
        <div className="p-3 rounded-xl mb-3 bg-white border border-warm-300" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
              style={{ backgroundColor: 'var(--color-primary)' }}>
              {user?.name?.[0]?.toUpperCase() || 'D'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-forest truncate">{user?.name || 'Doctor'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="badge badge-sage text-[10px] py-0 px-1.5">{user?.role || 'Doctor'}</span>
                <span className="text-[10px] text-text-muted truncate">{user?.department || 'Pulmonology'}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="flex-1 btn-secondary btn-sm justify-center text-xs" onClick={() => navigate('/doctor/settings')} title="Settings">
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          <button className="btn-sm btn-outline text-xs px-2.5" onClick={handleLogout} title="Sign Out"
            style={{ color: 'var(--color-error)', borderColor: '#FECACA' }}>
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}

