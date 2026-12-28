import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createReport,
  listReports,
  getReport,
  updateReport,
  finalizeReport,
  releaseReport,
} from '../controllers/reportController.js';

const router = Router();
router.use(authenticate);

// Doctor-only report authoring & signing (admin is read-only oversight)
router.post('/', authorize('doctor'), createReport);

// List reports (filtered strictly by role)
router.get('/', listReports);

// Get single report (RBAC + ownership enforced)
router.get('/:id', getReport);

// Update report (authoring doctor only, drafts only)
router.put('/:id', authorize('doctor'), updateReport);

// Finalize report (authoring doctor only)
router.patch('/:id/finalize', authorize('doctor'), finalizeReport);

// Explicitly release finalized report to patient (authoring doctor only)
router.patch('/:id/release', authorize('doctor'), releaseReport);

export default router;
