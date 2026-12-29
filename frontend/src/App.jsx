import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/common/ProtectedRoute'

// Role shells (each renders a single header, responsive drawer/sidebar, and <Outlet />)
import AdminLayout from './layouts/AdminLayout'
import DoctorLayout from './layouts/DoctorLayout'
import PatientLayout from './layouts/PatientLayout'

// Auth & Error pages
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import NotFoundPage from './pages/common/NotFoundPage'

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard'
import ManageDoctors from './pages/admin/ManageDoctors'
import ManagePatients from './pages/admin/ManagePatients'
import ExaminationRequestsAdmin from './pages/admin/ExaminationRequestsAdmin'
import AdminReportsOverview from './pages/admin/AdminReportsOverview'
import AdminNotifications from './pages/admin/AdminNotifications'
import AuditLogs from './pages/admin/AuditLogs'
import AdminSettings from './pages/admin/AdminSettings'

// Doctor pages
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import MyPatients from './pages/doctor/MyPatients'
import PatientChart from './pages/doctor/PatientChart'
import PatientChartOverview from './pages/doctor/PatientChartOverview'
import PatientChartScans from './pages/doctor/PatientChartScans'
import PatientRequests from './pages/doctor/PatientRequests'
import DoctorUploadXray from './pages/doctor/UploadXray'
import MedicalRecords from './pages/doctor/MedicalRecords'
import DoctorReports from './pages/doctor/Reports'
import DoctorNotifications from './pages/doctor/DoctorNotifications'
import Settings from './pages/settings/Settings'

// Shared Clinical Study Pages
import Scans from './pages/scans/Scans'
import ScanAnalysis from './pages/scans/ScanAnalysis'
import AIAnalysis from './pages/analysis/AIAnalysis'
import VQA from './pages/vqa/VQA'
import DiagnosticReport from './pages/reports/DiagnosticReport'

// Patient pages
import PatientHome from './pages/patient/PatientHome'
import PatientProfile from './pages/patient/PatientProfile'
import FindDoctors from './pages/patient/FindDoctors'
import MyExaminationRequests from './pages/patient/MyExaminationRequests'
import PatientUploadXray from './pages/patient/PatientUploadXray'
import MyXrayResults from './pages/patient/MyXrayResults'
import PatientScanDetail from './pages/patient/PatientScanDetail'
import MyMedicalRecords from './pages/patient/MyMedicalRecords'
import AIChatAssistant from './pages/patient/AIChatAssistant'
import ChatHistory from './pages/patient/ChatHistory'
import PatientNotifications from './pages/patient/PatientNotifications'

function RoleBasedRedirect() {
  const { user, isAuthenticated, loading } = useAuth()
  if (loading) return null
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />
  if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />
  if (user.role === 'doctor') return <Navigate to="/doctor/dashboard" replace />
  if (user.role === 'patient') return <Navigate to="/patient/home" replace />
  return <Navigate to="/login" replace />
}

function LegacyPatientsRedirect() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <Navigate to="/admin/patients" replace />
  if (user?.role === 'doctor') return <Navigate to="/doctor/my-patients" replace />
  return <Navigate to="/patient/home" replace />
}

function LegacyPatientDetailRedirect() {
  const { id } = useParams()
  const { user } = useAuth()
  if (user?.role === 'doctor' && id) return <Navigate to={`/doctor/patients/${id}/overview`} replace />
  if (user?.role === 'admin') return <Navigate to="/admin/patients" replace />
  return <Navigate to="/patient/home" replace />
}

function LegacyScansRedirect() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <Navigate to="/admin/scans" replace />
  if (user?.role === 'doctor') return <Navigate to="/doctor/scan-history" replace />
  return <Navigate to="/patient/my-results" replace />
}

function LegacyScanDetailRedirect() {
  const { id } = useParams()
  const { user } = useAuth()
  if (user?.role === 'patient' && id) return <Navigate to={`/patient/scans/${id}`} replace />
  if (user?.role === 'admin' && id) return <Navigate to={`/admin/scans/${id}`} replace />
  return <ScanAnalysis />
}

function LegacyReportDetailRedirect() {
  const { user } = useAuth()
  const Wrapper =
    user?.role === 'admin'
      ? AdminLayout
      : user?.role === 'patient'
        ? PatientLayout
        : DoctorLayout
  return (
    <Wrapper>
      <DiagnosticReport />
    </Wrapper>
  )
}

function DoctorNestedChartStudy() {
  const { patientId, scanId } = useParams()
  return <ScanAnalysis scanIdOverride={scanId} patientIdContext={patientId} />
}

function DoctorNestedChartVqa() {
  const { patientId, scanId } = useParams()
  return <VQA scanIdOverride={scanId} patientIdContext={patientId} />
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<RoleBasedRedirect />} />
          <Route path="/dashboard" element={<RoleBasedRedirect />} />

          {/* ── A. ADMIN SHELL & NESTED ROUTES ── */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="doctors" element={<ManageDoctors />} />
            <Route path="patients" element={<ManagePatients />} />
            <Route path="examination-requests" element={<ExaminationRequestsAdmin />} />
            <Route path="scans" element={<Scans />} />
            <Route path="scans/:id" element={<ScanAnalysis />} />
            <Route path="reports" element={<AdminReportsOverview />} />
            <Route path="notifications" element={<AdminNotifications />} />
            <Route path="audit-logs" element={<AuditLogs />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* ── B. DOCTOR SHELL & NESTED ROUTES ── */}
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DoctorDashboard />} />
            <Route path="my-patients" element={<MyPatients />} />
            <Route path="patient-requests" element={<PatientRequests />} />
            <Route path="upload-xray" element={<DoctorUploadXray />} />
            <Route path="scan-history" element={<Scans />} />
            <Route path="medical-records" element={<MedicalRecords />} />
            <Route path="reports" element={<DoctorReports />} />
            <Route path="ai-assistant" element={<VQA />} />
            <Route path="ai-status" element={<AIAnalysis />} />
            <Route path="notifications" element={<DoctorNotifications />} />
            <Route path="settings" element={<Settings />} />

            {/* Contextual Patient Chart Sub-routes */}
            <Route path="patients/:patientId" element={<PatientChart />}>
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<PatientChartOverview />} />
              <Route path="scans" element={<PatientChartScans />} />
              <Route path="scans/new" element={<DoctorUploadXray />} />
              <Route path="scans/:scanId" element={<DoctorNestedChartStudy />} />
              <Route path="scans/:scanId/chat" element={<DoctorNestedChartVqa />} />
              <Route path="records" element={<MedicalRecords />} />
              <Route path="reports" element={<DoctorReports />} />
              <Route path="reports/new" element={<DoctorReports />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* ── C. PATIENT SHELL & NESTED ROUTES ── */}
          <Route
            path="/patient"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="home" replace />} />
            <Route path="home" element={<PatientHome />} />
            <Route path="profile" element={<PatientProfile />} />
            <Route path="find-doctors" element={<FindDoctors />} />
            <Route path="my-requests" element={<MyExaminationRequests />} />
            <Route path="upload-xray" element={<PatientUploadXray />} />
            <Route path="my-results" element={<MyXrayResults />} />
            <Route path="scans/:id" element={<PatientScanDetail />} />
            <Route path="my-records" element={<MyMedicalRecords />} />
            <Route path="ai-chat" element={<AIChatAssistant />} />
            <Route path="chat-history" element={<ChatHistory />} />
            <Route path="notifications" element={<PatientNotifications />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* ── D. LEGACY DEEP LINKS & ROLE-AWARE REDIRECTS ── */}
          <Route path="/patients" element={<ProtectedRoute allowedRoles={['doctor', 'admin']}><LegacyPatientsRedirect /></ProtectedRoute>} />
          <Route path="/patients/:id" element={<ProtectedRoute allowedRoles={['doctor', 'admin']}><LegacyPatientDetailRedirect /></ProtectedRoute>} />
          <Route path="/scans" element={<ProtectedRoute allowedRoles={['doctor', 'admin', 'patient']}><LegacyScansRedirect /></ProtectedRoute>} />
          <Route path="/scans/new" element={<ProtectedRoute allowedRoles={['doctor', 'patient']}><RoleBasedRedirect /></ProtectedRoute>} />
          <Route
            path="/scans/:id"
            element={
              <ProtectedRoute allowedRoles={['doctor', 'admin', 'patient']}>
                <DoctorLayout>
                  <LegacyScanDetailRedirect />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports/:id"
            element={
              <ProtectedRoute allowedRoles={['doctor', 'admin', 'patient']}>
                <LegacyReportDetailRedirect />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vqa/:scanId"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout>
                  <VQA />
                </DoctorLayout>
              </ProtectedRoute>
            }
          />

          {/* Explicit 404 for unknown routes */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App
