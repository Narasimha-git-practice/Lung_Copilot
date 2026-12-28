import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, UserCheck, ScanLine, FileText,
  MessageSquare, LogOut, Settings, ChevronRight, Bell,
  ClipboardList, BarChart2, Shield, Stethoscope, Activity,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const NAV_SECTIONS = [
  {
    label: 'Administration',
    items: [
      { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
      { to: '/admin/doctors', label: 'Manage Doctors', icon: UserCheck },
      { to: '/admin/patients', label: 'Manage Patients', icon: Users },
    ],
  },
  {
    label: 'Clinical Operations',
    items: [
      { to: '/admin/examination-requests', label: 'Examination Requests', icon: ClipboardList },
      { to: '/admin/scans', label: 'Scan & Medical Records', icon: ScanLine },
      { to: '/admin/reports', label: 'Reports Overview', icon: BarChart2 },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: Shield },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
]

export default function AdminSidebar() {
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
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-base font-bold text-forest leading-tight">Lung Copilot</p>
            <p className="text-[11px] font-medium text-text-secondary mt-0.5">Admin Control Panel</p>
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
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-forest truncate">{user?.name || 'Admin'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="badge badge-sage text-[10px] py-0 px-1.5">Admin</span>
                <span className="text-[10px] text-text-muted truncate">{user?.department || 'System'}</span>
              </div>
            </div>
          </div>
        </div>
        <button
          className="w-full btn-sm btn-outline text-xs justify-center"
          onClick={handleLogout}
          style={{ color: 'var(--color-error)', borderColor: '#FECACA' }}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  )
}

