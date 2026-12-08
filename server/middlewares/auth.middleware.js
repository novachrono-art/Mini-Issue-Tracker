import env from '../config/env.js';
import AuthService from '../services/auth.service.js';
import UserRepository from '../repositories/user.repository.js';
import { AUTH_COOKIE_NAME } from '../controllers/auth.controller.js';
import { ForbiddenError, UnauthorizedError } from '../utils/AppError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * AuthMiddleware Class
 * -----------------------------------------------------------------------------
 * Responsibility: Stateless JWT Cookie Verification & CSRF Origin Guard
 *
 * WHY NEEDED:
 * Cookie-based auth eliminates XSS token theft from localStorage, but requires
 * server-side JWT signature verification, active user checks, and Origin/CSRF
 * verification on state-changing requests.
 *
 * WHY BETTER:
 * Centralizes authentication and CSRF checks in reusable Express middlewares
 * that attach a verified `req.user` identity to downstream controllers.
 */
class AuthMiddleware {
  /**
   * @param {AuthService} [authService]
   * @param {UserRepository} [userRepository]
   */
  constructor(
    authService = new AuthService(),
    userRepository = new UserRepository()
  ) {
    this.authService = authService;
    this.userRepository = userRepository;
  }

  /**
   * Verifies the HttpOnly JWT cookie and attaches `req.user = { id, email, name }`.
   */
  authenticate = async (req, _res, next) => {
    try {
      const token = req.cookies?.[AUTH_COOKIE_NAME];
      if (!token || typeof token !== 'string') {
        throw new UnauthorizedError('Authentication required. Please sign in.', 'AUTH_REQUIRED');
      }

      const decoded = this.authService.verifyToken(token);
      if (!decoded?.sub || typeof decoded.sub !== 'string') {
        throw new UnauthorizedError('Invalid authentication payload.', 'INVALID_TOKEN_PAYLOAD');
      }

      const user = await this.userRepository.findById(decoded.sub);
      if (!user) {
        throw new UnauthorizedError('User account no longer exists.', 'USER_NOT_FOUND');
      }

      req.user = {
        id: String(user._id),
        email: user.email,
        name: user.name,
      };

      return next();
    } catch (error) {
      return next(error);
    }
  };

  /**
   * CSRF Defense-in-Depth for Cookie-Authenticated Mutations:
   * On POST/PUT/PATCH/DELETE, verifies that either:
   *  1) The request Origin (or Referer) matches the server's Host / X-Forwarded-Host
   *     (or configured CLIENT_ORIGIN), OR
   *  2) The client sent a custom `X-Requested-With` header (triggers CORS preflight).
   */
  static verifyCsrfOrigin(req, _res, next) {
    if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      return next();
    }

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;
    const customHeader = req.headers['x-requested-with'];

    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    const configuredClientOrigin = env.CLIENT_ORIGIN.trim().toLowerCase();

    if (originHeader) {
      try {
        const originUrl = new URL(originHeader);
        const matchesHost = expectedHost && originUrl.host.toLowerCase() === expectedHost;
        const matchesConfigured =
          configuredClientOrigin && originUrl.origin.toLowerCase() === configuredClientOrigin;

        if (matchesHost || matchesConfigured) {
          return next();
        }
        return next(new ForbiddenError('Cross-origin request rejected by CSRF guard.', 'CSRF_ORIGIN_MISMATCH'));
      } catch {
        return next(new ForbiddenError('Malformed Origin header.', 'CSRF_INVALID_ORIGIN'));
      }
    }

    if (refererHeader) {
      try {
        const refererUrl = new URL(refererHeader);
        if (expectedHost && refererUrl.host.toLowerCase() === expectedHost) {
          return next();
        }
      } catch {
        return next(new ForbiddenError('Malformed Referer header.', 'CSRF_INVALID_REFERER'));
      }
    }

    if (customHeader) {
      return next();
    }

    return next(
      new ForbiddenError(
        'Missing Origin or X-Requested-With header on state-changing request.',
        'CSRF_HEADER_REQUIRED'
      )
    );
  }
}

export default AuthMiddleware;
