import BaseRepository from './base.repository.js';
import Issue from '../models/issue.model.js';

/**
 * Escapes RegExp metacharacters to prevent Regular Expression Denial of Service
 * (ReDoS) and unexpected regex behavior from untrusted search input.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * IssueRepository Class
 * -----------------------------------------------------------------------------
 * Inheritance: Extends BaseRepository<Issue>
 *
 * WHY NEEDED:
 * Centralizes all Issue persistence logic and guarantees that every read,
 * update, and delete query is strictly scoped by `userId` at the database level
 * to eliminate IDOR (Insecure Direct Object Reference) vulnerabilities.
 */
class IssueRepository extends BaseRepository {
  constructor() {
    super(Issue);
  }

  /**
   * Queries issues owned by `userId` with optional case-insensitive title search
   * and exact status/priority filters, sorted newest-first.
   *
   * @param {string} userId
   * @param {{ search?: string, status?: string, priority?: string }} [filters]
   * @returns {Promise<any[]>}
   */
  async findByUserWithFilters(userId, { search, status, priority } = {}) {
    const query = { userId };

    if (typeof status === 'string' && status.trim()) {
      query.status = status.trim();
    }

    if (typeof priority === 'string' && priority.trim()) {
      query.priority = priority.trim();
    }

    if (typeof search === 'string' && search.trim()) {
      const safePattern = escapeRegex(search.trim().slice(0, 100));
      query.title = { $regex: safePattern, $options: 'i' };
    }

    return this.findMany(query, null, { sort: { createdAt: -1 } });
  }

  /**
   * Fetches a single issue only if it belongs to `userId`.
   *
   * @param {string} issueId
   * @param {string} userId
   * @returns {Promise<any | null>}
   */
  async findByIdAndUser(issueId, userId) {
    if (!this.isValidId(issueId)) {
      return null;
    }
    return this.findOne({ _id: issueId, userId });
  }

  /**
   * Atomic ownership-scoped update.
   * ---------------------------------------------------------------------------
   * WHY SUPERIOR TO TWO-STEP `findById` -> check owner -> `save/update`:
   * 1. Prevents TOCTOU (Time-of-Check to Time-of-Use) race conditions where
   *    ownership or document state could change between read and write.
   * 2. Cuts database network round-trips by 50% (1 atomic `findOneAndUpdate`
   *    instead of 2 sequential queries).
   *
   * @param {string} issueId
   * @param {string} userId
   * @param {Record<string, any>} updateData
   * @returns {Promise<any | null>}
   */
  async updateByIdAndUser(issueId, userId, updateData) {
    if (!this.isValidId(issueId)) {
      return null;
    }
    return this.updateOne(
      { _id: issueId, userId },
      updateData,
      { new: true, runValidators: true }
    );
  }

  /**
   * Atomic ownership-scoped delete.
   * Executes authorization and deletion in a single atomic database round-trip,
   * eliminating TOCTOU race conditions and halving DB latency.
   *
   * @param {string} issueId
   * @param {string} userId
   * @returns {Promise<any | null>}
   */
  async deleteByIdAndUser(issueId, userId) {
    if (!this.isValidId(issueId)) {
      return null;
    }
    return this.deleteOne({ _id: issueId, userId });
  }
}

export default IssueRepository;
