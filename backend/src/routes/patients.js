import { Router } from 'express';
import {
  listPatients,
  searchPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient,
} from '../controllers/patientController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Protect all patient routes with JWT authentication
router.use(authenticate);

// Quick search
router.get('/search', searchPatients);

// Patient CRUD routes
router.route('/')
  .get(listPatients)
  .post(authorize('doctor', 'admin'), createPatient);

router.route('/:id')
  .get(getPatientById)
  .put(authorize('doctor', 'admin'), updatePatient)
  .delete(authorize('doctor', 'admin'), deletePatient);

export default router;
