import RoleShell from '../components/common/RoleShell'
import PatientSidebar from '../components/common/PatientSidebar'

export default function PatientLayout({ children, title }) {
  return (
    <RoleShell
      defaultTitle={title || 'Patient Portal'}
      notificationsPath="/patient/notifications"
      sidebarContent={({ onNavigate }) => <PatientSidebar onNavigate={onNavigate} />}
    >
      {children}
    </RoleShell>
  )
}
