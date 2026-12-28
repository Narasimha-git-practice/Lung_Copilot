import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Heart, AlertCircle, Loader2, UserPlus, ArrowLeft } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    gender: 'Male',
    dateOfBirth: '',
    address: '',
    role: 'patient',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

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
      navigate('/patient/profile', { replace: true })
    } else {
      setErrorMessage(result.error || 'Registration failed.')
    }
  }

  return (
    <div className="min-h-screen bg-warm-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background: 'radial-gradient(circle at 50% 20%, #E8F0E5 0%, transparent 60%)',
        }}
      />

      <div className="relative w-full max-w-lg animate-slide-up">
        <div className="bg-white p-8 rounded-2xl border border-warm-300 shadow-card">
          {/* Logo & Header */}
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-sage-100 flex items-center justify-center border border-sage-200 mb-3 text-sage-600 shadow-sm">
              <Heart className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-forest tracking-tight">Create Patient Account</h1>
            <p className="text-text-secondary text-xs mt-1 font-medium">
              Join the Lung Copilot platform to request chest X-ray evaluations and consult with specialists
            </p>
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 mb-5 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Johnathan Miller"
                className="input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="patient@example.com"
                className="input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="input"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Phone Number <span className="text-text-muted font-normal text-[11px]">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 (555) 000-0000"
                  className="input"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                  Gender <span className="text-text-muted font-normal text-[11px]">(Optional)</span>
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="input"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                Date of Birth <span className="text-text-muted font-normal text-[11px]">(Optional)</span>
              </label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-forest mb-1.5">
                Residential Address <span className="text-text-muted font-normal text-[11px]">(Optional)</span>
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="City, State, Zip"
                className="input"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary w-full mt-4 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold tracking-wide disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering Account...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Create Account & Continue</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-warm-200 text-center">
            <Link
              to="/login"
              className="text-xs text-text-secondary hover:text-forest inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Already have an account? Sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

