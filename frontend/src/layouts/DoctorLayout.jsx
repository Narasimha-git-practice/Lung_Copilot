import RoleShell from '../components/common/RoleShell'
import DoctorSidebar from '../components/common/DoctorSidebar'

export default function DoctorLayout({ children, title }) {
  return (
    <RoleShell
      defaultTitle={title || 'Physician Workspace'}
      notificationsPath="/doctor/notifications"
      sidebarContent={({ onNavigate }) => <DoctorSidebar onNavigate={onNavigate} />}
    >
      {children}
    </RoleShell>
  )
}
