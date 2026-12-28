import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  getAdminDashboard,
  listDoctors,
  createDoctor,
  updateDoctor,
  toggleDoctorStatus,
  listPatientUsers,
  listAuditLogs,
  getAdminSettings,
  updateAdminSettings,
  getIdentityAudit,
  repairIdentityLink,
} from '../controllers/adminController.js';

const router = Router();
router.use(authenticate, authorize('admin'));

// Admin dashboard stats
router.get('/dashboard', getAdminDashboard);

// Doctor management
router.get('/doctors', listDoctors);
router.post('/doctors', createDoctor);
router.put('/doctors/:id', updateDoctor);
router.patch('/doctors/:id/toggle-status', toggleDoctorStatus);

// Patient users
router.get('/patients', listPatientUsers);

// Audit logs
router.get('/audit-logs', listAuditLogs);

// Persisted system settings
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);

// Patient identity link audit & explicit repair
router.get('/identity-audit', getIdentityAudit);
router.post('/identity-audit/repair', repairIdentityLink);

export default router;

