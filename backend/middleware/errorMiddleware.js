class AppError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File exceeds maximum allowed size.' });
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors && err.errors[0] ? err.errors[0].path : 'field';
    return res.status(409).json({ error: `A record with that ${field} already exists.` });
  }
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({ error: err.errors.map((e) => e.message).join(', ') });
  }

  const status = err.status || 500;
  const payload = { error: status < 500 ? err.message : 'Internal server error.' };
  if (err.details) payload.details = err.details;
  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }
  return res.status(status).json(payload);
}

module.exports = { AppError, notFound, errorHandler };
