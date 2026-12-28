import { verifyToken } from '../utils/token.js';
import User from '../models/User.js';

/**
 * Middleware to protect routes via Bearer JWT token.
 */
export async function authenticate(req, res, next) {
  let token = null;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    const error = new Error('Access denied. No authorization token provided.');
    error.statusCode = 401;
    return next(error);
  }

  try {
    const decoded = verifyToken(token);

    // Find user in database to ensure account is active and still exists
    const user = await User.findById(decoded.id);

    if (!user) {
      const error = new Error('The user belonging to this token no longer exists.');
      error.statusCode = 401;
      return next(error);
    }

    if (!user.isActive) {
      const error = new Error('User account is deactivated. Please contact an administrator.');
      error.statusCode = 403;
      return next(error);
    }

    req.user = user;
    next();
  } catch (err) {
    const error = new Error(
      err.name === 'TokenExpiredError'
        ? 'Authorization token has expired. Please log in again.'
        : 'Invalid authorization token.'
    );
    error.statusCode = 401;
    return next(error);
  }
}

/**
 * Middleware for role-based access control.
 * @param {...string} roles - e.g. 'doctor', 'admin', 'patient'
 */
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      const error = new Error('Authentication required.');
      error.statusCode = 401;
      return next(error);
    }

    if (!roles.includes(req.user.role)) {
      const error = new Error(
        `Access denied. Role '${req.user.role}' is not authorized for this resource.`
      );
      error.statusCode = 403;
      return next(error);
    }

    next();
  };
}
