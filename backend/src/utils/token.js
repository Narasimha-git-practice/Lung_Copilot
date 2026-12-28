import jwt from 'jsonwebtoken';
import config from '../config/index.js';

/**
 * Generate signed JWT token for user payload.
 * @param {object} payload - e.g. { id, email, role }
 * @returns {string} Signed JWT token
 */
export function generateToken(payload) {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn || '60m',
  });
}

/**
 * Verify JWT token.
 * @param {string} token
 * @returns {object} Decoded payload
 */
export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}
