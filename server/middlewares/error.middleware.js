import env from '../config/env.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/AppError.js';

/**
 * ErrorMiddleware Class
 * -----------------------------------------------------------------------------
 * Responsibility: Centralized Express error translation and uniform JSON output.
 *
 * WHY NEEDED:
 * Without a centralized handler, Mongoose CastErrors, duplicate key errors,
 * JWT exceptions, and unexpected runtime faults leak stack traces or return
 * inconsistent payloads.
 *
 * WHY BETTER:
 * Normalizes infrastructure errors (Mongoose/JWT) into domain-level AppError
 * instances and guarantees a single, predictable API error contract.
 */
class ErrorMiddleware {
  /**
   * Wraps async Express route handlers so rejected Promises forward directly
   * to ErrorMiddleware.handle via next(err).
   *
   * @param {Function} fn
   * @returns {Function}
   */
  static asyncHandler(fn) {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * 404 fallback middleware for unmatched API routes.
   */
  static notFound(req, _res, next) {
    next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
  }

  /**
   * Global Express error-handling middleware (4-argument signature).
   */
  static handle(err, _req, res, _next) {
    const normalizedError = ErrorMiddleware.#normalizeError(err);

    const statusCode = normalizedError.statusCode || 500;
    const isOperational = Boolean(normalizedError.isOperational);
    const isDev = env.NODE_ENV === 'development';

    if (!isOperational) {
      console.error('[UnhandledError]', err);
    }

    const payload = {
      success: false,
      status: normalizedError.status || 'error',
      errorCode: isOperational ? normalizedError.errorCode : 'INTERNAL_ERROR',
      message: isOperational ? normalizedError.message : 'An unexpected internal error occurred.',
    };

    if (isDev && err?.stack) {
      payload.stack = err.stack;
    }

    res.status(statusCode).json(payload);
  }

  /**
   * Translates third-party/ODM exceptions into AppError instances.
   * @param {any} err
   * @returns {AppError}
   */
  static #normalizeError(err) {
    if (err instanceof AppError) {
      return err;
    }

    // Invalid MongoDB ObjectId (Mongoose CastError)
    if (err?.name === 'CastError') {
      return new BadRequestError(`Invalid ${err.path} format.`, 'INVALID_ID');
    }

    // Mongoose Schema validation failure
    if (err?.name === 'ValidationError' && err.errors) {
      const messages = Object.values(err.errors).map((e) => e.message);
      return new BadRequestError(messages.join(' '), 'VALIDATION_ERROR');
    }

    // MongoDB unique index violation (e.g., duplicate email)
    if (err?.code === 11000) {
      const fields = Object.keys(err.keyPattern || {});
      const fieldLabel = fields.length > 0 ? fields.join(', ') : 'resource';
      return new ConflictError(`An account or record with this ${fieldLabel} already exists.`, 'DUPLICATE_KEY');
    }

    // JWT failures
    if (err?.name === 'JsonWebTokenError') {
      return new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
    }

    if (err?.name === 'TokenExpiredError') {
      return new UnauthorizedError('Authentication session expired. Please sign in again.', 'TOKEN_EXPIRED');
    }

    return new AppError(err?.message || 'Internal Server Error', 500, 'INTERNAL_ERROR');
  }
}

export default ErrorMiddleware;
