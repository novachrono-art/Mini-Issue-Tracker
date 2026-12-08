import env from '../config/env.js';
import AuthService from '../services/auth.service.js';

export const AUTH_COOKIE_NAME = 'mit_access_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * AuthController Class
 * -----------------------------------------------------------------------------
 * Layer: Controller Layer (HTTP Transport & Cookie Management)
 *
 * WHY NEEDED:
 * Isolates Express `req`/`res` parsing and HTTP-only cookie serialization from
 * domain rules in AuthService.
 *
 * WHY BETTER:
 * AuthService stays framework-agnostic while AuthController enforces secure
 * cookie flags (`HttpOnly`, `Secure`, `SameSite`, and `Partitioned` for TLS
 * iframe contexts) in one central place.
 */
class AuthController {
  /**
   * @param {AuthService} [authService]
   */
  constructor(authService = new AuthService()) {
    this.authService = authService;
  }

  /**
   * POST /api/auth/register
   */
  register = async (req, res) => {
    const { name, email, password } = req.body ?? {};
    const { user, token } = await this.authService.register({ name, email, password });

    this.#attachAuthCookie(req, res, token);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      data: { user },
    });
  };

  /**
   * POST /api/auth/login
   */
  login = async (req, res) => {
    const { email, password } = req.body ?? {};
    const { user, token } = await this.authService.login({ email, password });

    this.#attachAuthCookie(req, res, token);

    res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      data: { user },
    });
  };

  /**
   * POST /api/auth/logout
   */
  logout = async (req, res) => {
    this.#clearAuthCookie(req, res);

    res.status(200).json({
      success: true,
      message: 'Signed out successfully.',
    });
  };

  /**
   * GET /api/auth/me
   */
  getMe = async (req, res) => {
    const user = await this.authService.getCurrentUser(req.user.id);

    res.status(200).json({
      success: true,
      data: { user },
    });
  };

  /**
   * Emits an HttpOnly JWT cookie.
   * Uses `SameSite=Strict` for direct same-origin deployments, and
   * `SameSite=None; Secure; Partitioned` when served over HTTPS inside
   * embedded cross-site contexts.
   */
  #buildCookieAttributes(req, maxAgeMs) {
    const isHttps =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      env.NODE_ENV === 'production';

    const useStrictSameSite = env.COOKIE_SAME_SITE === 'strict' || !isHttps;

    const parts = [
      `Path=/`,
      `HttpOnly`,
      `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    ];

    if (isHttps) {
      parts.push('Secure');
    }

    if (useStrictSameSite) {
      parts.push('SameSite=Strict');
    } else {
      parts.push('SameSite=None');
      parts.push('Partitioned');
    }

    return parts;
  }

  #attachAuthCookie(req, res, token) {
    const attrs = this.#buildCookieAttributes(req, SEVEN_DAYS_MS);
    res.append('Set-Cookie', `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs.join('; ')}`);
  }

  #clearAuthCookie(req, res) {
    const attrs = this.#buildCookieAttributes(req, 0);
    attrs.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    res.append('Set-Cookie', `${AUTH_COOKIE_NAME}=; ${attrs.join('; ')}`);
  }
}

export default AuthController;
