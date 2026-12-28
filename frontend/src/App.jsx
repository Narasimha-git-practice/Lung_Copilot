import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/common/ProtectedRoute'

// Auth pages
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard'
import ManageDoctors from './pages/admin/ManageDoctors'
import ManagePatients from './pages/admin/ManagePatients'
import ExaminationRequestsAdmin from './pages/admin/ExaminationRequestsAdmin'
import AuditLogs from './pages/admin/AuditLogs'
import AdminSettings from './pages/admin/AdminSettings'

// Doctor pages
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import MyPatients from './pages/doctor/MyPatients'
import PatientRequests from './pages/doctor/PatientRequests'
import DoctorUploadXray from './pages/doctor/UploadXray'
import MedicalRecords from './pages/doctor/MedicalRecords'
import DoctorReports from './pages/doctor/Reports'
import DoctorNotifications from './pages/doctor/DoctorNotifications'

// Shared / Clinical Existing Pages
import Scans from './pages/scans/Scans'
import ScanAnalysis from './pages/scans/ScanAnalysis'
import AIAnalysis from './pages/analysis/AIAnalysis'
import VQA from './pages/vqa/VQA'
import Settings from './pages/settings/Settings'
import PatientDetails from './pages/patients/PatientDetails'

// Patient pages
import PatientProfile from './pages/patient/PatientProfile'
import FindDoctors from './pages/patient/FindDoctors'
import MyExaminationRequests from './pages/patient/MyExaminationRequests'
import PatientUploadXray from './pages/patient/PatientUploadXray'
import MyXrayResults from './pages/patient/MyXrayResults'
import MyMedicalRecords from './pages/patient/MyMedicalRecords'
import AIChatAssistant from './pages/patient/AIChatAssistant'
import ChatHistory from './pages/patient/ChatHistory'
import PatientNotifications from './pages/patient/PatientNotifications'

// Layouts
import AdminLayout from './layouts/AdminLayout'
import DoctorLayout from './layouts/DoctorLayout'

/**
 * RoleBasedRedirect — redirects authenticated users to their primary dashboard.
 */
function RoleBasedRedirect() {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) return null

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />
  }
  if (user.role === 'doctor') {
    return <Navigate to="/doctor/dashboard" replace />
  }
  if (user.role === 'patient') {
    return <Navigate to="/patient/profile" replace />
  }

  return <Navigate to="/login" replace />
}

/**
 * App — root component with React Router and AuthProvider.
 */
function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Root Redirect based on user role */}
          <Route path="/" element={<RoleBasedRedirect />} />
          <Route path="/dashboard" element={<RoleBasedRedirect />} />

          {/* ══════════════════════════════════════════════════════
              A. ADMIN ROUTES (allowedRoles=['admin'])
             ══════════════════════════════════════════════════════ */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/doctors"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManageDoctors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/patients"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManagePatients />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/examination-requests"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ExaminationRequestsAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/scans"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout title="System Scans & Medical Records">
                  <Scans />
                </AdminLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DoctorReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DoctorNotifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AuditLogs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminSettings />
              </ProtectedRoute>
            }
          />

          {/* ══════════════════════════════════════════════════════
              B. DOCTOR ROUTES (allowedRoles=['doctor'])
             ══════════════════════════════════════════════════════ */}
          <Route
            path="/doctor/dashboard"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/my-patients"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <MyPatients />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/patient-requests"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <PatientRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/upload-xray"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorUploadXray />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/scan-history"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout title="Radiograph Worklist & History">
                  <Scans />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/medical-records"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <MedicalRecords />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/reports"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/ai-assistant"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout title="AI Assistant / Visual Consultation">
                  <VQA />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/notifications"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorNotifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor/settings"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout title="Physician Settings">
                  <Settings />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />

          {/* Deep inspection routes for doctor */}
          <Route
            path="/scans/:id"
            element={
              <ProtectedRoute allowedRoles={['doctor', 'admin']}>
                <DoctorLayout title="Radiograph Inspection">
                  <ScanAnalysis />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/patients/:id"
            element={
              <ProtectedRoute allowedRoles={['doctor', 'admin']}>
                <DoctorLayout title="Patient Chart">
                  <PatientDetails />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />

          {/* ══════════════════════════════════════════════════════
              C. PATIENT ROUTES (allowedRoles=['patient'])
             ══════════════════════════════════════════════════════ */}
          <Route
            path="/patient/profile"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <PatientProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/find-doctors"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <FindDoctors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/my-requests"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <MyExaminationRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/upload-xray"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <PatientUploadXray />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/my-results"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <MyXrayResults />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/my-records"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <MyMedicalRecords />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/ai-chat"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <AIChatAssistant />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/chat-history"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <ChatHistory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/notifications"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <PatientNotifications />
              </ProtectedRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<RoleBasedRedirect />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App
