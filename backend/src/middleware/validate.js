/**
 * Request validation middleware for authentication inputs.
 */
export function validateRegister(req, res, next) {
  const { name, email, password, role } = req.body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    const error = new Error('Name is required');
    error.statusCode = 400;
    return next(error);
  }

  if (!email || !/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(email)) {
    const error = new Error('A valid email address is required');
    error.statusCode = 400;
    return next(error);
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    const error = new Error('Password must be at least 6 characters long');
    error.statusCode = 400;
    return next(error);
  }

  if (role && !['patient', 'doctor', 'admin'].includes(role)) {
    const error = new Error('Role must be one of: patient, doctor, admin');
    error.statusCode = 400;
    return next(error);
  }

  next();
}

export function validateLogin(req, res, next) {
  const { email, password } = req.body;

  if (!email || !password) {
    const error = new Error('Please provide both email and password');
    error.statusCode = 400;
    return next(error);
  }

  next();
}
