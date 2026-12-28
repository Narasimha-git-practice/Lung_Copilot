import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Stethoscope, Eye, EyeOff, AlertCircle, Loader2, UserCheck, Shield, UserPlus, Heart } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'

const IS_DEMO_UI_OPT_IN =
  Boolean(import.meta.env?.DEV) && import.meta.env?.VITE_ENABLE_DEMO_LOGIN !== 'false'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register, isAuthenticated, user, loading: authLoading } = useAuth()

  const [activeTab, setActiveTab] = useState('login')
  const [portalConfig, setPortalConfig] = useState({
    facilityName: 'Lung Co-Pilot',
    allowPatientSelfRegistration: true,
    demoModeEnabled: false,
  })

  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [signupName, setSignupName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    authApi
      .config()
      .then((res) => {
        if (res.data?.success) {
          setPortalConfig({
            facilityName: res.data.facilityName || 'Lung Co-Pilot',
            allowPatientSelfRegistration: res.data.allowPatientSelfRegistration !== false,
            demoModeEnabled: Boolean(res.data.demoModeEnabled),
          })
        }
      })
      .catch(() => {})
  }, [])

  const getRoleLanding = (role) => {
    switch (role) {
      case 'admin':
        return '/admin/dashboard'
      case 'doctor':
        return '/doctor/dashboard'
      case 'patient':
        return '/patient/home'
      default:
        return '/login'
    }
  }

  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      const fromPath = location.state?.from?.pathname
      const target = fromPath || getRoleLanding(user.role)
      navigate(target, { replace: true })
    }
  }, [isAuthenticated, user, authLoading, navigate, location])

  const handleLogin = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email address and password.')
      return
    }

    setIsSubmitting(true)
    const result = await login(email.trim(), password)
    setIsSubmitting(false)

    if (result.success) {
      navigate(getRoleLanding(result.user.role), { replace: true })
    } else {
      setErrorMessage(result.error || 'Invalid email or password.')
    }
  }

  const handlePatientSignup = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!signupName.trim() || !signupEmail.trim() || !signupPassword) {
      setErrorMessage('Please fill in your name, email, and password.')
      return
    }
    if (signupPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.')
      return
    }
    if (signupPassword !== signupConfirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    const result = await register({
      name: signupName.trim(),
      email: signupEmail.trim(),
      password: signupPassword,
      role: 'patient',
    })
    setIsSubmitting(false)

    if (result.success) {
      navigate('/patient/home', { replace: true })
    } else {
      setErrorMessage(result.error || 'Failed to create patient account.')
    }
  }

  const fillCredentials = (quickEmail, quickPassword) => {
    setEmail(quickEmail)
    setPassword(quickPassword)
    setErrorMessage('')
    setActiveTab('login')
  }

  const showDevQuickLogin = IS_DEMO_UI_OPT_IN && portalConfig.demoModeEnabled

  return (
    <div className="min-h-screen bg-warm-50 flex items-center justify-center p-4">
      <div className="relative w-full max-w-md animate-slide-up">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-warm-300 shadow-card">
          <div className="flex flex-col items-center mb-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sage-100 flex items-center justify-center border border-sage-200 mb-3 text-sage-600 shadow-sm">
              <Stethoscope className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-forest tracking-tight">
              {portalConfig.facilityName}
            </h1>
            <p className="text-text-secondary text-sm mt-1">
              Sign in for Admin, Physician, or Patient access
            </p>
          </div>

          {portalConfig.allowPatientSelfRegistration && (
            <div className="flex rounded-xl bg-warm-100 p-1 mb-5 border border-warm-200">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('login')
                  setErrorMessage('')
                }}
                className={`flex-1 min-h-[40px] py-2 text-xs font-semibold rounded-lg transition-all ${
                  activeTab === 'login' ? 'bg-white text-forest shadow-sm' : 'text-text-secondary hover:text-forest'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('patient-signup')
                  setErrorMessage('')
                }}
                className={`flex-1 min-h-[40px] py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'patient-signup'
                    ? 'bg-sage-600 text-white shadow-sm'
                    : 'text-text-secondary hover:text-forest'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>New Patient Sign Up</span>
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 mb-5 text-rose-800 text-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="input-label">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.com"
                  className="input min-h-[44px]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="input-label">Password</label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="input pr-11 min-h-[44px]"
                  />
                  <button
                    type="button"
                    id="toggle-password-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-text-muted hover:text-forest"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                id="login-submit-btn"
                type="submit"
                disabled={isSubmitting}
                className="btn-primary min-h-[44px] w-full mt-2 flex items-center justify-center gap-2 text-sm font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePatientSignup} className="space-y-3.5">
              <div className="p-2.5 rounded-lg bg-sage-50 border border-sage-200 text-forest text-xs flex items-center gap-2">
                <Heart className="w-4 h-4 text-sage-600 flex-shrink-0" />
                <span>Create a patient account to upload chest X-rays and consult with physicians.</span>
              </div>

              <div>
                <label className="input-label">Full Name *</label>
                <input
                  type="text"
                  required
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="Full name"
                  className="input min-h-[44px]"
                />
              </div>

              <div>
                <label className="input-label">Email Address *</label>
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="patient@example.com"
                  className="input min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="input-label">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="input min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="input-label">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className="input min-h-[44px]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary min-h-[44px] w-full flex items-center justify-center gap-2 text-sm font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Create Patient Account</span>
                  </>
                )}
              </button>
            </form>
          )}

          {showDevQuickLogin && (
            <div className="mt-6 pt-5 border-t border-warm-200">
              <p className="text-center text-xs text-text-secondary mb-2.5 font-medium flex items-center justify-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sage-600" />
                <span>Development Demo Quick-Fill (Synthetic Accounts)</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillCredentials('admin@hospital.com', 'Admin@123')}
                  className="btn-secondary min-h-[40px] text-xs justify-center font-semibold"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillCredentials('doctor@hospital.com', 'Doctor@123')}
                  className="btn-secondary min-h-[40px] text-xs justify-center font-semibold"
                >
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={() => fillCredentials('patient@hospital.com', 'Patient@123')}
                  className="btn-secondary min-h-[40px] text-xs justify-center font-semibold"
                >
                  Patient
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
