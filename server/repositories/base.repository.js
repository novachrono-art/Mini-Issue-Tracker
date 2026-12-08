import mongoose from 'mongoose';

/**
 * BaseRepository (Abstract Base Class)
 * -----------------------------------------------------------------------------
 * Pattern: Repository Pattern + OOP Inheritance (DRY / Template Abstraction)
 *
 * WHY NEEDED:
 * Repeating Mongoose CRUD queries (`Model.findById`, `Model.create`, etc.) in
 * every service or controller leads to boilerplate duplication and tightly
 * couples business logic to Mongoose's API.
 *
 * WHY BETTER:
 * Encapsulates generic data-access primitives in a reusable base class.
 * Subclasses (UserRepository, IssueRepository) inherit standard CRUD operations
 * and only add domain-specific queries (e.g., findByEmail, findByUserWithFilters).
 */
class BaseRepository {
  /**
   * @param {import('mongoose').Model<any>} model - Mongoose Model instance
   */
  constructor(model) {
    if (new.target === BaseRepository) {
      throw new TypeError('BaseRepository is abstract and cannot be instantiated directly.');
    }
    if (!model) {
      throw new Error('BaseRepository requires a valid Mongoose Model.');
    }
    this.model = model;
  }

  /**
   * Validates a MongoDB ObjectId string before hitting the database.
   * @param {string} id
   * @returns {boolean}
   */
  isValidId(id) {
    return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
  }

  /**
   * Creates and persists a new document.
   * @param {Record<string, any>} data
   * @returns {Promise<any>}
   */
  async create(data) {
    return this.model.create(data);
  }

  /**
   * Finds a document by its primary _id.
   * @param {string} id
   * @param {string | Record<string, any> | null} [projection]
   * @param {Record<string, any>} [options]
   * @returns {Promise<any | null>}
   */
  async findById(id, projection = null, options = {}) {
    if (!this.isValidId(id)) {
      return null;
    }
    let query = this.model.findById(id, projection, options);
    if (options.select) {
      query = query.select(options.select);
    }
    if (options.lean) {
      query = query.lean();
    }
    return query.exec();
  }

  /**
   * Finds a single document matching a filter object.
   * @param {Record<string, any>} filter
   * @param {string | Record<string, any> | null} [projection]
   * @param {Record<string, any>} [options]
   * @returns {Promise<any | null>}
   */
  async findOne(filter, projection = null, options = {}) {
    let query = this.model.findOne(filter, projection, options);
    if (options.select) {
      query = query.select(options.select);
    }
    if (options.lean) {
      query = query.lean();
    }
    return query.exec();
  }

  /**
   * Finds multiple documents with optional sorting, pagination, and lean mode.
   * @param {Record<string, any>} [filter]
   * @param {string | Record<string, any> | null} [projection]
   * @param {Record<string, any>} [options]
   * @returns {Promise<any[]>}
   */
  async findMany(filter = {}, projection = null, options = {}) {
    let query = this.model.find(filter, projection);
    if (options.sort) {
      query = query.sort(options.sort);
    }
    if (typeof options.skip === 'number') {
      query = query.skip(options.skip);
    }
    if (typeof options.limit === 'number') {
      query = query.limit(options.limit);
    }
    if (options.lean) {
      query = query.lean();
    }
    return query.exec();
  }

  /**
   * Counts documents matching a filter.
   * @param {Record<string, any>} [filter]
   * @returns {Promise<number>}
   */
  async count(filter = {}) {
    return this.model.countDocuments(filter).exec();
  }

  /**
   * Updates a document by _id.
   * @param {string} id
   * @param {Record<string, any>} updateData
   * @param {Record<string, any>} [options]
   * @returns {Promise<any | null>}
   */
  async updateById(id, updateData, options = {}) {
    if (!this.isValidId(id)) {
      return null;
    }
    return this.model
      .findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
        ...options,
      })
      .exec();
  }

  /**
   * Updates a single document matching a scoped filter (prevents IDOR when filter includes userId).
   * @param {Record<string, any>} filter
   * @param {Record<string, any>} updateData
   * @param {Record<string, any>} [options]
   * @returns {Promise<any | null>}
   */
  async updateOne(filter, updateData, options = {}) {
    return this.model
      .findOneAndUpdate(filter, updateData, {
        new: true,
        runValidators: true,
        ...options,
      })
      .exec();
  }

  /**
   * Deletes a document by _id.
   * @param {string} id
   * @returns {Promise<any | null>}
   */
  async deleteById(id) {
    if (!this.isValidId(id)) {
      return null;
    }
    return this.model.findByIdAndDelete(id).exec();
  }

  /**
   * Deletes a single document matching a scoped filter (prevents IDOR when filter includes userId).
   * @param {Record<string, any>} filter
   * @returns {Promise<any | null>}
   */
  async deleteOne(filter) {
    return this.model.findOneAndDelete(filter).exec();
  }
}

export default BaseRepository;
