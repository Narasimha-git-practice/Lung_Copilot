import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Dashboard() {
  const navigate = useNavigate()
  const { isAdmin, isDoctor, isPatient } = useAuth()

  useEffect(() => {
    if (isAdmin) navigate('/admin/dashboard', { replace: true })
    else if (isDoctor) navigate('/doctor/dashboard', { replace: true })
    else if (isPatient) navigate('/patient/home', { replace: true })
    else navigate('/login', { replace: true })
  }, [isAdmin, isDoctor, isPatient, navigate])

  return null
}
