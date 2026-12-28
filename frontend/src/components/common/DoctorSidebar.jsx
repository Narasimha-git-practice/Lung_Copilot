import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, ScanLine, FileText,
  LogOut, Settings, ChevronRight, Bell,
  ClipboardList, Stethoscope, Upload,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const NAV_SECTIONS = [
  {
    label: 'Clinical Workflow',
    items: [
      { to: '/doctor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/doctor/patient-requests', label: 'Requests', icon: ClipboardList },
      { to: '/doctor/my-patients', label: 'My Patients', icon: Users },
      { to: '/doctor/scan-history', label: 'Review Queue', icon: ScanLine },
      { to: '/doctor/reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    label: 'Tools & Account',
    items: [
      { to: '/doctor/upload-xray', label: 'Upload X-ray', icon: Upload },
      { to: '/doctor/notifications', label: 'Notifications', icon: Bell },
      { to: '/doctor/settings', label: 'Settings', icon: Settings },
    ],
  },
]

export default function DoctorSidebar({ onNavigate }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="px-5 py-4 border-b border-[#E8EDE5] flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#4D7C5B] text-white shadow-sm">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold text-[#29382E] leading-tight">Lung Co-Pilot</p>
            <p className="text-xs font-medium text-[#5E6B60] mt-0.5">Physician Workspace</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Doctor navigation">
        {NAV_SECTIONS.map(({ label, items }) => (
          <div key={label}>
            <p className="px-3 mb-2 text-xs font-semibold text-[#5E6B60]">{label}</p>
            <div className="space-y-1">
              {items.map(({ to, label: lbl, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => onNavigate?.()}
                  className={({ isActive }) =>
                    `nav-item min-h-[44px] group${isActive ? ' active' : ''}`
                  }
                >
                  <Icon className="w-4 h-4 flex-shrink-0 text-[#5E6B60] group-[.active]:text-[#4D7C5B]" />
                  <span className="flex-1 text-sm">{lbl}</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-70 group-[.active]:opacity-90 transition-opacity text-[#4D7C5B]" />
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-4 bg-[#FAFAF5] border-t border-[#E8EDE5] flex-shrink-0 space-y-3">
        <div className="p-3 rounded-xl bg-white border border-[#DCE5D8] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#4D7C5B] text-white font-bold text-sm flex-shrink-0">
            {user?.name?.[0]?.toUpperCase() || 'D'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#29382E] truncate">{user?.name || 'Doctor'}</p>
            <p className="text-xs text-[#5E6B60] truncate">{user?.department || 'Pulmonology'}</p>
          </div>
        </div>
        <button
          type="button"
          className="w-full min-h-[44px] btn-outline text-sm justify-center focus:outline-none focus:ring-2 focus:ring-[#4D7C5B]"
          onClick={handleLogout}
          style={{ color: 'var(--color-error)', borderColor: '#FECACA' }}
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )
}
