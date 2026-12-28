import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import LoadingSpinner from './LoadingSpinner'
import { ShieldAlert } from 'lucide-react'

/**
 * ProtectedRoute component — guards routes requiring authentication and role-based access.
 *
 * @param {{ children: React.ReactNode, allowedRoles?: string[] }} props
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-warm-50">
        <LoadingSpinner message="Verifying authentication session..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <div className="flex h-screen items-center justify-center bg-warm-50 p-6">
        <div className="card max-w-md p-8 text-center space-y-4 bg-white border border-warm-300 shadow-card">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 text-rose-600" />
          </div>
          <h2 className="text-xl font-bold text-forest">Access Restricted</h2>
          <p className="text-text-secondary text-xs leading-relaxed">
            Your current account role (<span className="text-rose-600 font-semibold uppercase">{user?.role}</span>) does not have authorization to access this clinical resource.
          </p>
          <button
            onClick={() => window.history.back()}
            className="btn-primary btn-sm mx-auto"
          >
            Go Back
          </button>
        </div>
      </div>
    )
  }

  return children
}
