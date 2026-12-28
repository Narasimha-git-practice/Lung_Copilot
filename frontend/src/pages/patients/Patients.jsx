import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Patients() {
  const navigate = useNavigate()
  const { isDoctor, isAdmin } = useAuth()

  useEffect(() => {
    if (isDoctor) navigate('/doctor/my-patients', { replace: true })
    else if (isAdmin) navigate('/admin/patients', { replace: true })
    else navigate('/', { replace: true })
  }, [isDoctor, isAdmin, navigate])

  return null
}
