/**
 * Unified error handling middleware
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.status || err.statusCode || 500;
  const errorCode = err.code || (statusCode === 404 ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR');
  const message = err.message || 'An unexpected server error occurred.';

  // Log server errors for debugging, excluding stack traces in response
  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.url} ->`, err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: message,
      details: err.details || undefined,
    },
  });
}

function notFoundHandler(req, res, next) {
  // If requesting an API route, return JSON error
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Resource not found at ${req.method} ${req.originalUrl}`,
      },
    });
  }
  // Otherwise pass along to next or static files
  next();
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
