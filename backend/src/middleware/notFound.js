/**
 * 404 Not Found middleware.
 */
export function notFound(req, res, next) {
  const error = new Error(`Endpoint not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}
