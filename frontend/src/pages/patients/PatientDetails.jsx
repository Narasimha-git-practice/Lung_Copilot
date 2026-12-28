import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

/**
 * Legacy /patients/:id redirector to contextual chart route by role.
 */
export default function PatientDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isDoctor, isAdmin } = useAuth()

  useEffect(() => {
    if (isDoctor && id) {
      navigate(`/doctor/patients/${id}/overview`, { replace: true })
    } else if (isAdmin) {
      navigate('/admin/patients', { replace: true })
    } else {
      navigate('/', { replace: true })
    }
  }, [id, isDoctor, isAdmin, navigate])

  return null
}
