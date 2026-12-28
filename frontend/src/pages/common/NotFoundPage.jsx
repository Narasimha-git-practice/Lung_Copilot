import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function NotFoundPage({
  title = 'Page Not Found',
  message = 'The requested clinical page or record route does not exist.',
}) {
  const { user } = useAuth()
  const homePath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'doctor'
        ? '/doctor/dashboard'
        : user?.role === 'patient'
          ? '/patient/home'
          : '/login'

  return (
    <div className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
      <div className="card max-w-md w-full p-8 text-center space-y-4 bg-white border border-[#DCE5D8]">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#29382E]">{title}</h2>
        <p className="text-sm text-[#5E6B60] leading-relaxed">{message}</p>
        <Link to={homePath} className="btn-primary min-h-[44px] justify-center w-full">
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Home</span>
        </Link>
      </div>
    </div>
  )
}
