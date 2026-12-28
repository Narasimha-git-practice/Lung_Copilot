import { Router } from 'express';
import {
  register,
  login,
  getMe,
  seedUsers,
  listAvailableDoctors,
  updateProfile,
  getAuthConfig,
} from '../controllers/authController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateRegister, validateLogin } from '../middleware/validate.js';

const router = Router();

// Public routes
router.get('/config', getAuthConfig);
router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/seed', seedUsers);

// Public: list available doctors (for patient find-a-doctor)
router.get('/doctors', listAvailableDoctors);

// Protected routes
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);

// Role-protected test route
router.get('/admin-only', authenticate, authorize('admin'), (req, res) => {
  res.status(200).json({ success: true, message: 'Admin access granted' });
});

export default router;
