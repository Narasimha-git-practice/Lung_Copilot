import RoleShell from '../components/common/RoleShell'
import AdminSidebar from '../components/common/AdminSidebar'

export default function AdminLayout({ children, title }) {
  return (
    <RoleShell
      defaultTitle={title || 'Admin Console'}
      notificationsPath="/admin/notifications"
      sidebarContent={({ onNavigate }) => <AdminSidebar onNavigate={onNavigate} />}
    >
      {children}
    </RoleShell>
  )
}
