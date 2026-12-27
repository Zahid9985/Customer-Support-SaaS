class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
      request_id: req.requestId || null,
      details: [],
    },
  });
}

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR');
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred.'
      : err.message || 'The request could not be processed.';

  if (statusCode >= 500) {
    console.error(`[${req.requestId || 'no-id'}]`, err);
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      request_id: req.requestId || null,
      details: Array.isArray(err.details) ? err.details : [],
    },
  });
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
