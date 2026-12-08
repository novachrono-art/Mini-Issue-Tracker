import BaseRepository from './base.repository.js';
import User from '../models/user.model.js';

/**
 * UserRepository Class
 * -----------------------------------------------------------------------------
 * Inheritance: Extends BaseRepository<User>
 *
 * WHY NEEDED:
 * Keeps User-specific persistence queries (like lookup by normalized email with
 * optional password hash projection) isolated from AuthService business logic.
 */
class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  /**
   * Finds a user by normalized email address.
   *
   * @param {string} email
   * @param {boolean} [includePassword=false] - Explicitly opt-in to password hash for login verification
   * @returns {Promise<any | null>}
   */
  async findByEmail(email, includePassword = false) {
    if (typeof email !== 'string') {
      return null;
    }
    const normalizedEmail = email.trim().toLowerCase();
    return this.findOne(
      { email: normalizedEmail },
      null,
      includePassword ? { select: '+password' } : {}
    );
  }

  /**
   * Checks whether an email is already registered without hydrating full docs.
   *
   * @param {string} email
   * @returns {Promise<boolean>}
   */
  async existsByEmail(email) {
    if (typeof email !== 'string') {
      return false;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.model.exists({ email: normalizedEmail });
    return Boolean(existing);
  }
}

export default UserRepository;
