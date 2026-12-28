import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createReport,
  listReports,
  getReport,
  updateReport,
  finalizeReport,
} from '../controllers/reportController.js';

const router = Router();
router.use(authenticate);

// Create report (doctor only)
router.post('/', authorize('doctor', 'admin'), createReport);

// List reports (filtered by role)
router.get('/', listReports);

// Get single report
router.get('/:id', getReport);

// Update report (doctor only, drafts)
router.put('/:id', authorize('doctor'), updateReport);

// Finalize report (doctor only)
router.patch('/:id/finalize', authorize('doctor'), finalizeReport);

export default router;

