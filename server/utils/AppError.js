/**
 * AppError Hierarchy
 * -----------------------------------------------------------------------------
 * Pattern: OOP Inheritance & Polymorphism + Static Factory Methods
 *
 * WHY NEEDED:
 * Ad-hoc `res.status(400).json(...)` calls scattered across controllers create
 * inconsistent API error shapes and repetitive try/catch boilerplate.
 *
 * WHY BETTER:
 * Extends native `Error` to classify expected operational failures (4xx/5xx)
 * cleanly. Follows the Open/Closed Principle so ErrorMiddleware handles any
 * subclass uniformly without conditional branching per route.
 */
export class AppError extends Error {
  /**
   * @param {string} message - Human-readable error message
   * @param {number} statusCode - HTTP status code
   * @param {string} [errorCode] - Machine-readable error identifier
   */
  constructor(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = String(statusCode).startsWith('4') ? 'fail' : 'error';
    this.errorCode = errorCode;
    this.isOperational = true;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  static badRequest(message = 'Bad request', errorCode = 'BAD_REQUEST') {
    return new BadRequestError(message, errorCode);
  }

  static unauthorized(message = 'Authentication required', errorCode = 'UNAUTHORIZED') {
    return new UnauthorizedError(message, errorCode);
  }

  static forbidden(message = 'Access denied', errorCode = 'FORBIDDEN') {
    return new ForbiddenError(message, errorCode);
  }

  static notFound(message = 'Resource not found', errorCode = 'NOT_FOUND') {
    return new NotFoundError(message, errorCode);
  }

  static conflict(message = 'Resource conflict', errorCode = 'CONFLICT') {
    return new ConflictError(message, errorCode);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', errorCode = 'BAD_REQUEST') {
    super(message, 400, errorCode);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', errorCode = 'UNAUTHORIZED') {
    super(message, 401, errorCode);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied', errorCode = 'FORBIDDEN') {
    super(message, 403, errorCode);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', errorCode = 'NOT_FOUND') {
    super(message, 404, errorCode);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource already exists', errorCode = 'CONFLICT') {
    super(message, 409, errorCode);
  }
}

export default AppError;
