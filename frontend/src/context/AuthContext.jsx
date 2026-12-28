import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authApi, clearClientSessionCaches } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // Keep user PII/clinical attributes in memory rather than persistent localStorage
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('access_token'))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const verifySession = useCallback(async () => {
    const storedToken = localStorage.getItem('access_token')
    if (!storedToken) {
      setUser(null)
      setToken(null)
      setLoading(false)
      return
    }

    try {
      const response = await authApi.me()
      if (response.data?.user) {
        setUser(response.data.user)
        setToken(storedToken)
      } else {
        clearClientSessionCaches()
        setUser(null)
        setToken(null)
      }
    } catch {
      clearClientSessionCaches()
      setUser(null)
      setToken(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    verifySession()
  }, [verifySession])

  const login = async (email, password) => {
    setError(null)
    try {
      const response = await authApi.login({ email, password })
      const { token: receivedToken, user: receivedUser } = response.data

      clearClientSessionCaches()
      localStorage.setItem('access_token', receivedToken)
      setToken(receivedToken)
      setUser(receivedUser)
      return { success: true, user: receivedUser }
    } catch (err) {
      const message =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Authentication failed. Please check your credentials.'
      setError(message)
      return { success: false, error: message }
    }
  }

  const register = async (userData) => {
    setError(null)
    try {
      const response = await authApi.register(userData)
      const { token: receivedToken, user: receivedUser } = response.data

      clearClientSessionCaches()
      localStorage.setItem('access_token', receivedToken)
      setToken(receivedToken)
      setUser(receivedUser)
      return { success: true, user: receivedUser }
    } catch (err) {
      const message =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Registration failed. Please check the provided information.'
      setError(message)
      return { success: false, error: message }
    }
  }

  const updateUser = (updatedUser) => {
    setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
  }

  const logout = () => {
    clearClientSessionCaches()
    setUser(null)
    setToken(null)
    setError(null)
  }

  const value = {
    user,
    token,
    loading,
    error,
    isAuthenticated: Boolean(user && token),
    isAdmin: user?.role === 'admin',
    isDoctor: user?.role === 'doctor',
    isPatient: user?.role === 'patient',
    login,
    register,
    logout,
    updateUser,
    refreshUser: verifySession,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
