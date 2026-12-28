import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function NewScan() {
  const navigate = useNavigate()
  const { isDoctor, isPatient } = useAuth()

  useEffect(() => {
    if (isDoctor) navigate('/doctor/upload-xray', { replace: true })
    else if (isPatient) navigate('/patient/upload-xray', { replace: true })
    else navigate('/', { replace: true })
  }, [isDoctor, isPatient, navigate])

  return null
}
