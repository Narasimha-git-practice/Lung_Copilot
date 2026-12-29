import config from '../config/index.js';

/**
 * Central Express error-handling middleware.
 * Distinguishes strict JSON/request validation failures from upstream ML service
 * failures and internal errors without leaking raw parser internals.
 */
export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  // Handle strict JSON body parser failures (e.g. body "null", malformed JSON)
  if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400) && 'body' in err)
  ) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON_BODY',
        category: 'request_validation',
        message: 'Malformed or unsupported JSON request payload. Expected a JSON object or array.',
        status: 400,
        timestamp: new Date().toISOString(),
        path: req.originalUrl,
      },
    });
  }

  const statusCode =
    err.statusCode ||
    err.status ||
    (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  const category =
    err.category ||
    (statusCode === 401 || statusCode === 403
      ? 'authorization'
      : statusCode === 400 || statusCode === 422
        ? 'request_validation'
        : statusCode === 502 || statusCode === 503 || statusCode === 504
          ? 'ml_service_failure'
          : 'server_error');

  const safeMessage =
    statusCode >= 500 && !err.expose && config.env === 'production'
      ? 'An unexpected server error occurred.'
      : err.message || 'Internal Server Error';

  const response = {
    error: {
      ...(err.code ? { code: err.code } : {}),
      category,
      message: safeMessage,
      status: statusCode,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    },
  };

  if (config.env === 'development' && err.stack) {
    response.error.stack = err.stack;
  }

  res.status(statusCode).json(response);
}
