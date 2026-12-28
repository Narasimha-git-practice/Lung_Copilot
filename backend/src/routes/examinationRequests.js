import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createExaminationRequest,
  listExaminationRequests,
  getExaminationRequest,
  respondToRequest,
  completeExamination,
} from '../controllers/examinationRequestController.js';

const router = Router();
router.use(authenticate);

// Patient submits a request
router.post('/', authorize('patient'), createExaminationRequest);

// List (filtered by role automatically in controller)
router.get('/', listExaminationRequests);

// Get single request
router.get('/:id', getExaminationRequest);

// Doctor responds (accept/reject)
router.patch('/:id/respond', authorize('doctor'), respondToRequest);

// Doctor marks complete
router.patch('/:id/complete', authorize('doctor'), completeExamination);

export default router;

