import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Heart, AlertCircle, Loader2, UserPlus, ArrowLeft } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../services/api'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [selfRegAllowed, setSelfRegAllowed] = useState(true)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    gender: 'Male',
    dateOfBirth: '',
    address: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    authApi
      .config()
      .then((res) => {
        if (res.data?.success) {
          setSelfRegAllowed(res.data.allowPatientSelfRegistration !== false)
        }
      })
      .catch(() => {})
  }, [])

  const handleRegister = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (form.password !== form.confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }
    if (form.password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.')
      return
    }

    setIsSubmitting(true)
    const result = await register({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      role: 'patient',
      phone: form.phone.trim(),
      gender: form.gender,
      dateOfBirth: form.dateOfBirth,
      address: form.address.trim(),
    })
    setIsSubmitting(false)

    if (result.success) {
      navigate('/patient/home', { replace: true })
    } else {
      setErrorMessage(result.error || 'Registration failed.')
    }
  }

  return (
    <div className="min-h-screen bg-warm-50 flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg animate-slide-up">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-warm-300 shadow-card">
          <div className="flex flex-col items-center mb-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sage-100 flex items-center justify-center border border-sage-200 mb-3 text-sage-600 shadow-sm">
              <Heart className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-forest tracking-tight">Create Patient Account</h1>
            <p className="text-text-secondary text-sm mt-1">
              Sign up to upload chest X-rays and send consultation requests to doctors
            </p>
          </div>

          {!selfRegAllowed ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm text-center space-y-3">
              <p>Patient self-registration is currently disabled by the system administrator.</p>
              <Link to="/login" className="btn-primary min-h-[44px] inline-flex text-sm">
                Return to Sign In
              </Link>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 mb-5 text-rose-800 text-sm">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="input-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Full name"
                    className="input min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="input-label">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="patient@example.com"
                    className="input min-h-[44px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="input-label">Password *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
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
                      value={form.confirmPassword}
                      onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                      placeholder="Repeat password"
                      className="input min-h-[44px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="input-label">Phone Number (Optional)</label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="input min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="input-label">Gender (Optional)</label>
                    <select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="input min-h-[44px]"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="input-label">Date of Birth (Optional)</label>
                    <input
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      className="input min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="input-label">Address (Optional)</label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="City, State"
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
                      <span>Create Account</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          <div className="mt-5 pt-4 border-t border-warm-200 text-center">
            <Link to="/login" className="text-sm text-text-secondary hover:text-forest inline-flex items-center gap-1.5">
              <ArrowLeft className="w-4 h-4" />
              <span>Already have an account? Sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
