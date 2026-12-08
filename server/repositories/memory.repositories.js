import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from '../models/issue.model.js';

const BCRYPT_SALT_ROUNDS = 12;

function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function isHexObjectId(id) {
  return typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * In-Memory User Repository (Preview Fallback)
 * -----------------------------------------------------------------------------
 * Implements the exact same interface as `UserRepository` so `AuthService` and
 * `AuthMiddleware` operate identically via Dependency Injection when no MongoDB
 * server is provisioned in the local preview sandbox.
 */
export class MemoryUserRepository {
  /** @type {Map<string, any>} */
  #usersById = new Map();

  isValidId(id) {
    return isHexObjectId(id);
  }

  async create({ name, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (await this.existsByEmail(normalizedEmail)) {
      const err = new Error('Duplicate email');
      // Mirror MongoDB duplicate key error code so ErrorMiddleware handles it identically
      err.code = 11000;
      err.keyPattern = { email: 1 };
      throw err;
    }

    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    const passwordHash = await bcrypt.hash(password, salt);
    const now = new Date().toISOString();
    const id = generateObjectId();

    const record = {
      _id: id,
      name: name.trim(),
      email: normalizedEmail,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    };

    this.#usersById.set(id, record);
    return this.#hydrateUser(record);
  }

  async findById(id) {
    if (!this.isValidId(id)) return null;
    const record = this.#usersById.get(id);
    return record ? this.#hydrateUser(record) : null;
  }

  async findByEmail(email) {
    if (typeof email !== 'string') return null;
    const normalized = email.trim().toLowerCase();
    for (const record of this.#usersById.values()) {
      if (record.email === normalized) {
        return this.#hydrateUser(record);
      }
    }
    return null;
  }

  async existsByEmail(email) {
    if (typeof email !== 'string') return false;
    const normalized = email.trim().toLowerCase();
    for (const record of this.#usersById.values()) {
      if (record.email === normalized) {
        return true;
      }
    }
    return false;
  }

  #hydrateUser(record) {
    return {
      _id: record._id,
      id: record._id,
      name: record.name,
      email: record.email,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      async comparePassword(candidatePassword) {
        if (typeof candidatePassword !== 'string' || !record.password) return false;
        return bcrypt.compare(candidatePassword, record.password);
      },
      toJSON() {
        return {
          id: record._id,
          name: record.name,
          email: record.email,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        };
      },
    };
  }
}

/**
 * In-Memory Issue Repository (Preview Fallback)
 * -----------------------------------------------------------------------------
 * Implements the exact same interface as `IssueRepository` so `IssueService`
 * enforces strict `userId` ownership isolation, regex-safe title search,
 * status/priority filtering, and newest-first sorting without MongoDB.
 */
export class MemoryIssueRepository {
  /** @type {Map<string, any>} */
  #issuesById = new Map();

  isValidId(id) {
    return isHexObjectId(id);
  }

  async create({ title, description, priority = 'Medium', status = 'Open', userId }) {
    const now = new Date().toISOString();
    const id = generateObjectId();

    const record = {
      _id: id,
      title: title.trim(),
      description: description.trim(),
      priority: ISSUE_PRIORITIES.includes(priority) ? priority : 'Medium',
      status: ISSUE_STATUSES.includes(status) ? status : 'Open',
      userId: String(userId),
      createdAt: now,
      updatedAt: now,
    };

    this.#issuesById.set(id, record);
    return this.#hydrateIssue(record);
  }

  async findByUserWithFilters(userId, { search, status, priority } = {}) {
    const ownerId = String(userId);
    const titleRegex =
      typeof search === 'string' && search.trim()
        ? new RegExp(escapeRegex(search.trim().slice(0, 100)), 'i')
        : null;

    const results = [];
    for (const record of this.#issuesById.values()) {
      if (record.userId !== ownerId) continue;
      if (typeof status === 'string' && status.trim() && record.status !== status.trim()) continue;
      if (typeof priority === 'string' && priority.trim() && record.priority !== priority.trim()) continue;
      if (titleRegex && !titleRegex.test(record.title)) continue;
      results.push(this.#hydrateIssue(record));
    }

    results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return results;
  }

  async findByIdAndUser(issueId, userId) {
    if (!this.isValidId(issueId)) return null;
    const record = this.#issuesById.get(issueId);
    if (!record || record.userId !== String(userId)) return null;
    return this.#hydrateIssue(record);
  }

  async updateByIdAndUser(issueId, userId, updateData) {
    if (!this.isValidId(issueId)) return null;
    const record = this.#issuesById.get(issueId);
    if (!record || record.userId !== String(userId)) return null;

    const updated = {
      ...record,
      ...updateData,
      updatedAt: new Date().toISOString(),
    };
    this.#issuesById.set(issueId, updated);
    return this.#hydrateIssue(updated);
  }

  async deleteByIdAndUser(issueId, userId) {
    if (!this.isValidId(issueId)) return null;
    const record = this.#issuesById.get(issueId);
    if (!record || record.userId !== String(userId)) return null;

    this.#issuesById.delete(issueId);
    return this.#hydrateIssue(record);
  }

  #hydrateIssue(record) {
    return {
      ...record,
      toJSON() {
        return {
          id: record._id,
          title: record.title,
          description: record.description,
          priority: record.priority,
          status: record.status,
          userId: record.userId,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        };
      },
    };
  }
}
