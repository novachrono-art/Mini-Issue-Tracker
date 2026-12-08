import IssueRepository from '../repositories/issue.repository.js';
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from '../models/issue.model.js';
import { BadRequestError, NotFoundError } from '../utils/AppError.js';

/**
 * IssueService Class
 * -----------------------------------------------------------------------------
 * Layer: Service Layer (Business Logic, Input Validation & Ownership Rules)
 * Pattern: Dependency Injection (receives IssueRepository via constructor)
 *
 * WHY NEEDED:
 * Separates validation rules, enum enforcement, and ownership error semantics
 * from Express HTTP controllers and Mongoose persistence queries.
 *
 * WHY BETTER:
 * Can be unit-tested in isolation with a mocked IssueRepository and enforces
 * strict input whitelisting to block NoSQL operator injection and mass-assignment.
 */
class IssueService {
  /**
   * @param {IssueRepository} [issueRepository]
   */
  constructor(issueRepository = new IssueRepository()) {
    this.issueRepository = issueRepository;
  }

  /**
   * Creates a new issue owned strictly by the authenticated `userId`.
   *
   * @param {string} userId
   * @param {{ title: unknown, description: unknown, priority?: unknown, status?: unknown }} input
   * @returns {Promise<Record<string, any>>}
   */
  async createIssue(userId, input) {
    const validated = this.#validateCreateInput(input);
    const created = await this.issueRepository.create({
      ...validated,
      userId,
    });
    return created.toJSON();
  }

  /**
   * Retrieves all issues belonging to `userId` matching optional search/filter criteria.
   *
   * @param {string} userId
   * @param {{ search?: unknown, status?: unknown, priority?: unknown }} [query]
   * @returns {Promise<Record<string, any>[]>}
   */
  async getUserIssues(userId, query = {}) {
    const filters = this.#validateFilterQuery(query);
    const issues = await this.issueRepository.findByUserWithFilters(userId, filters);
    return issues.map((issue) => issue.toJSON());
  }

  /**
   * Retrieves a single issue owned by `userId`.
   * Returns 404 NotFoundError if missing OR owned by another user to avoid
   * leaking existence of private issue IDs.
   *
   * @param {string} issueId
   * @param {string} userId
   * @returns {Promise<Record<string, any>>}
   */
  async getIssueById(issueId, userId) {
    this.#assertValidObjectId(issueId);
    const issue = await this.issueRepository.findByIdAndUser(issueId, userId);
    if (!issue) {
      throw new NotFoundError('Issue not found.', 'ISSUE_NOT_FOUND');
    }
    return issue.toJSON();
  }

  /**
   * Atomically updates an issue owned by `userId`.
   *
   * @param {string} issueId
   * @param {string} userId
   * @param {Record<string, unknown>} input
   * @returns {Promise<Record<string, any>>}
   */
  async updateIssue(issueId, userId, input) {
    this.#assertValidObjectId(issueId);
    const updateData = this.#validateUpdateInput(input);

    const updated = await this.issueRepository.updateByIdAndUser(issueId, userId, updateData);
    if (!updated) {
      throw new NotFoundError('Issue not found.', 'ISSUE_NOT_FOUND');
    }
    return updated.toJSON();
  }

  /**
   * Atomically deletes an issue owned by `userId`.
   *
   * @param {string} issueId
   * @param {string} userId
   * @returns {Promise<Record<string, any>>}
   */
  async deleteIssue(issueId, userId) {
    this.#assertValidObjectId(issueId);
    const deleted = await this.issueRepository.deleteByIdAndUser(issueId, userId);
    if (!deleted) {
      throw new NotFoundError('Issue not found.', 'ISSUE_NOT_FOUND');
    }
    return deleted.toJSON();
  }

  #assertValidObjectId(issueId) {
    if (!this.issueRepository.isValidId(issueId)) {
      throw new BadRequestError('Invalid issue ID format.', 'INVALID_ISSUE_ID');
    }
  }

  #validateCreateInput({ title, description, priority, status } = {}) {
    if (typeof title !== 'string' || typeof description !== 'string') {
      throw new BadRequestError('Title and description must be valid text values.', 'INVALID_INPUT_TYPE');
    }

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    if (cleanTitle.length < 3 || cleanTitle.length > 150) {
      throw new BadRequestError('Title must be between 3 and 150 characters.', 'INVALID_TITLE');
    }

    if (cleanDescription.length < 1 || cleanDescription.length > 5000) {
      throw new BadRequestError('Description must be between 1 and 5000 characters.', 'INVALID_DESCRIPTION');
    }

    const validated = {
      title: cleanTitle,
      description: cleanDescription,
    };

    if (priority !== undefined) {
      if (typeof priority !== 'string' || !ISSUE_PRIORITIES.includes(priority)) {
        throw new BadRequestError(
          `Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}.`,
          'INVALID_PRIORITY'
        );
      }
      validated.priority = priority;
    }

    if (status !== undefined) {
      if (typeof status !== 'string' || !ISSUE_STATUSES.includes(status)) {
        throw new BadRequestError(
          `Status must be one of: ${ISSUE_STATUSES.join(', ')}.`,
          'INVALID_STATUS'
        );
      }
      validated.status = status;
    }

    return validated;
  }

  #validateUpdateInput(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestError('Invalid update payload.', 'INVALID_INPUT_TYPE');
    }

    const updateData = {};

    if (input.title !== undefined) {
      if (typeof input.title !== 'string') {
        throw new BadRequestError('Title must be a text value.', 'INVALID_INPUT_TYPE');
      }
      const cleanTitle = input.title.trim();
      if (cleanTitle.length < 3 || cleanTitle.length > 150) {
        throw new BadRequestError('Title must be between 3 and 150 characters.', 'INVALID_TITLE');
      }
      updateData.title = cleanTitle;
    }

    if (input.description !== undefined) {
      if (typeof input.description !== 'string') {
        throw new BadRequestError('Description must be a text value.', 'INVALID_INPUT_TYPE');
      }
      const cleanDescription = input.description.trim();
      if (cleanDescription.length < 1 || cleanDescription.length > 5000) {
        throw new BadRequestError('Description must be between 1 and 5000 characters.', 'INVALID_DESCRIPTION');
      }
      updateData.description = cleanDescription;
    }

    if (input.priority !== undefined) {
      if (typeof input.priority !== 'string' || !ISSUE_PRIORITIES.includes(input.priority)) {
        throw new BadRequestError(
          `Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}.`,
          'INVALID_PRIORITY'
        );
      }
      updateData.priority = input.priority;
    }

    if (input.status !== undefined) {
      if (typeof input.status !== 'string' || !ISSUE_STATUSES.includes(input.status)) {
        throw new BadRequestError(
          `Status must be one of: ${ISSUE_STATUSES.join(', ')}.`,
          'INVALID_STATUS'
        );
      }
      updateData.status = input.status;
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestError(
        'Provide at least one field to update (title, description, priority, or status).',
        'EMPTY_UPDATE_PAYLOAD'
      );
    }

    return updateData;
  }

  #validateFilterQuery({ search, status, priority } = {}) {
    const filters = {};

    if (search !== undefined && search !== '') {
      if (typeof search !== 'string') {
        throw new BadRequestError('Search query must be a text value.', 'INVALID_SEARCH_QUERY');
      }
      filters.search = search.trim();
    }

    if (status !== undefined && status !== '' && status !== 'All') {
      if (typeof status !== 'string' || !ISSUE_STATUSES.includes(status)) {
        throw new BadRequestError(
          `Status filter must be one of: ${ISSUE_STATUSES.join(', ')}.`,
          'INVALID_STATUS_FILTER'
        );
      }
      filters.status = status;
    }

    if (priority !== undefined && priority !== '' && priority !== 'All') {
      if (typeof priority !== 'string' || !ISSUE_PRIORITIES.includes(priority)) {
        throw new BadRequestError(
          `Priority filter must be one of: ${ISSUE_PRIORITIES.join(', ')}.`,
          'INVALID_PRIORITY_FILTER'
        );
      }
      filters.priority = priority;
    }

    return filters;
  }
}

export default IssueService;
