import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import UserRepository from '../repositories/user.repository.js';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * AuthService Class
 * -----------------------------------------------------------------------------
 * Layer: Service Layer (Business Logic & Security Rules)
 * Pattern: Dependency Injection (receives UserRepository via constructor)
 *
 * WHY NEEDED:
 * Keeps password validation, duplicate checks, token generation, and user
 * serialization decoupled from Express HTTP req/res objects.
 *
 * WHY BETTER:
 * Enables unit-testing business rules with a mocked UserRepository and
 * enforces consistent input sanitization against NoSQL operator injection.
 */
class AuthService {
  /**
   * @param {UserRepository} [userRepository]
   */
  constructor(userRepository = new UserRepository()) {
    this.userRepository = userRepository;
  }

  /**
   * Resolves the JWT signing secret from centralized env config.
   * @returns {string}
   */
  static getJwtSecret() {
    return env.JWT_SECRET;
  }

  /**
   * Resolves JWT expiration window.
   * @returns {string}
   */
  static getJwtExpiresIn() {
    return env.JWT_EXPIRES_IN;
  }

  /**
   * Registers a new user account and returns a sanitized user DTO + JWT.
   *
   * @param {{ name: unknown, email: unknown, password: unknown }} input
   * @returns {Promise<{ user: Record<string, any>, token: string }>}
   */
  async register({ name, email, password }) {
    const validated = this.#validateRegisterInput({ name, email, password });

    const emailExists = await this.userRepository.existsByEmail(validated.email);
    if (emailExists) {
      throw new ConflictError('An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const createdUser = await this.userRepository.create(validated);
    const userDto = createdUser.toJSON();
    const token = this.signToken(userDto);

    return { user: userDto, token };
  }

  /**
   * Authenticates an existing user with constant-message failure handling
   * to prevent account enumeration.
   *
   * @param {{ email: unknown, password: unknown }} input
   * @returns {Promise<{ user: Record<string, any>, token: string }>}
   */
  async login({ email, password }) {
    const validated = this.#validateLoginInput({ email, password });

    const user = await this.userRepository.findByEmail(validated.email, true);
    const isPasswordValid = user ? await user.comparePassword(validated.password) : false;

    if (!user || !isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const userDto = user.toJSON();
    const token = this.signToken(userDto);

    return { user: userDto, token };
  }

  /**
   * Retrieves the currently authenticated user profile.
   *
   * @param {string} userId
   * @returns {Promise<Record<string, any>>}
   */
  async getCurrentUser(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User session is no longer valid.', 'USER_NOT_FOUND');
    }
    return user.toJSON();
  }

  /**
   * Signs a stateless JWT containing minimal subject claims (no PII bloat).
   *
   * @param {{ id: string, email: string }} userDto
   * @returns {string}
   */
  signToken(userDto) {
    return jwt.sign(
      { sub: userDto.id, email: userDto.email },
      AuthService.getJwtSecret(),
      {
        expiresIn: AuthService.getJwtExpiresIn(),
        algorithm: 'HS256',
      }
    );
  }

  /**
   * Verifies a JWT string and returns the decoded payload.
   *
   * @param {string} token
   * @returns {import('jsonwebtoken').JwtPayload}
   */
  verifyToken(token) {
    if (typeof token !== 'string' || !token.trim()) {
      throw new UnauthorizedError('Authentication token missing.', 'TOKEN_MISSING');
    }
    return jwt.verify(token, AuthService.getJwtSecret(), {
      algorithms: ['HS256'],
    });
  }

  /**
   * Strict runtime type & format validation prevents NoSQL operator injection
   * (e.g., rejects objects like `{ "$gt": "" }` in JSON request bodies).
   */
  #validateRegisterInput({ name, email, password }) {
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      throw new BadRequestError('Name, email, and password must be valid text values.', 'INVALID_INPUT_TYPE');
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new BadRequestError('Name must be between 2 and 80 characters.', 'INVALID_NAME');
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw new BadRequestError('Please provide a valid email address.', 'INVALID_EMAIL');
    }

    if (password.length < 8 || password.length > 128) {
      throw new BadRequestError('Password must be between 8 and 128 characters.', 'INVALID_PASSWORD');
    }

    return {
      name: cleanName,
      email: cleanEmail,
      password,
    };
  }

  #validateLoginInput({ email, password }) {
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new BadRequestError('Email and password must be valid text values.', 'INVALID_INPUT_TYPE');
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail) || !password) {
      throw new BadRequestError('Please provide a valid email and password.', 'INVALID_CREDENTIALS_FORMAT');
    }

    return {
      email: cleanEmail,
      password,
    };
  }
}

export default AuthService;
