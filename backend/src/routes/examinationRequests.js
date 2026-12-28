import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createExaminationRequest,
  listExaminationRequests,
  getExaminationRequest,
  respondToRequest,
  attachExistingScan,
  completeExamination,
} from '../controllers/examinationRequestController.js';

const router = Router();
router.use(authenticate);

// Patient submits a request
router.post('/', authorize('patient'), createExaminationRequest);

// List (filtered strictly by role in controller)
router.get('/', listExaminationRequests);

// Get single request
router.get('/:id', getExaminationRequest);

// Doctor responds (accept/reject)
router.patch('/:id/respond', authorize('doctor'), respondToRequest);

// Patient attaches an existing X-ray scan to an accepted consultation
router.patch('/:id/attach-scan', authorize('patient'), attachExistingScan);

// Doctor marks complete
router.patch('/:id/complete', authorize('doctor'), completeExamination);

export default router;
