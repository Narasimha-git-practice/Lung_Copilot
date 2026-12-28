import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { Stethoscope, Eye, EyeOff, AlertCircle, Loader2, UserCheck, Shield, UserPlus, Heart } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

/**
 * Login & Patient Registration — Clean Role-Aware Authentication.
 * Roles strictly enforced: Admin, Doctor, Patient.
 * Styled with Sage Green & Warm White Healthcare Design System.
 */
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register, isAuthenticated, user, loading: authLoading } = useAuth()

  // Tab state: 'login' | 'patient-signup'
  const [activeTab, setActiveTab] = useState('login')

  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('doctor@hospital.com')
  const [password, setPassword] = useState('Doctor@123')
  
  // Patient Signup form fields
  const [signupName, setSignupName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const getRoleLanding = (role) => {
    switch (role) {
      case 'admin':
        return '/admin/dashboard'
      case 'doctor':
        return '/doctor/dashboard'
      case 'patient':
        return '/patient/profile'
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
      const target = getRoleLanding(result.user.role)
      navigate(target, { replace: true })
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
      navigate('/patient/profile', { replace: true })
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

  return (
    <div className="min-h-screen bg-warm-50 flex items-center justify-center p-4">
      {/* Subtle nature-inspired background accent */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background: 'radial-gradient(circle at 50% 20%, #E8F0E5 0%, transparent 60%)',
        }}
      />

      <div className="relative w-full max-w-md animate-slide-up">
        {/* Card */}
        <div className="bg-white p-8 rounded-2xl border border-warm-300 shadow-card">
          {/* Logo & Header */}
          <div className="flex flex-col items-center mb-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-sage-100 flex items-center justify-center border border-sage-200 mb-3 text-sage-600 shadow-sm">
              <Stethoscope className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-forest tracking-tight">Lung Copilot</h1>
            <p className="text-text-secondary text-xs mt-1 font-medium">
              Diagnostic Co-Pilot & Clinical Workflow Platform
            </p>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex rounded-xl bg-warm-100 p-1 mb-5 border border-warm-200">
            <button
              type="button"
              onClick={() => { setActiveTab('login'); setErrorMessage(''); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'login'
                  ? 'bg-white text-forest shadow-sm'
                  : 'text-text-secondary hover:text-forest'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('patient-signup'); setErrorMessage(''); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'patient-signup'
                  ? 'bg-sage-600 text-white shadow-sm'
                  : 'text-text-secondary hover:text-forest'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Patient Sign Up</span>
            </button>
          </div>

          {/* Error alert */}
          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 mb-5 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === 'login' ? (
            /* SIGN IN FORM */
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Account Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@hospital.com"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input pr-10"
                  />
                  <button
                    type="button"
                    id="toggle-password-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-forest transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                id="login-submit-btn"
                type="submit"
                disabled={isSubmitting}
                className="btn-primary w-full mt-3 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold tracking-wide disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Authenticating...</span>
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
            /* NEW PATIENT SIGNUP FORM */
            <form onSubmit={handlePatientSignup} className="space-y-3.5">
              <div className="p-2.5 rounded-lg bg-sage-50 border border-sage-200 text-forest text-xs flex items-center gap-2">
                <Heart className="w-4 h-4 text-sage-600 flex-shrink-0" />
                <span>Instant sign up for patients to submit X-rays and connect with physicians.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="e.g. Anand Kumar"
                  className="input text-xs py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="patient@example.com"
                  className="input text-xs py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="input text-xs py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1">
                    Confirm *
                  </label>
                  <input
                    type="password"
                    required
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className="input text-xs py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary w-full mt-2 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold tracking-wide disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Patient Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Complete Patient Sign Up</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Quick Demo Sign In for 3 Roles */}
          <div className="mt-6 pt-5 border-t border-warm-200">
            <p className="text-center text-xs text-text-secondary mb-2.5 font-medium flex items-center justify-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sage-600" />
              <span>Quick Demo Sign-In (Click role to test)</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillCredentials('admin@hospital.com', 'Admin@123')}
                className="btn-secondary text-xs justify-center py-2 px-2 font-semibold hover:border-sage-500"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('doctor@hospital.com', 'Doctor@123')}
                className="btn-secondary text-xs justify-center py-2 px-2 font-semibold hover:border-sage-500"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('patient@hospital.com', 'Patient@123')}
                className="btn-secondary text-xs justify-center py-2 px-2 font-semibold bg-sage-100 text-forest hover:bg-sage-200 border-sage-300"
              >
                Patient
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
