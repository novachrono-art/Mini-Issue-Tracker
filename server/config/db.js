import mongoose from 'mongoose';
import env from './env.js';

/**
 * Database Singleton Class
 * -----------------------------------------------------------------------------
 * Pattern: Singleton (Creational Design Pattern)
 *
 * WHY NEEDED:
 * In Node.js / Express (and especially during hot-reloads or high concurrency),
 * creating new Mongoose connections per request or module import exhausts the
 * MongoDB connection pool and leaks sockets.
 *
 * WHY BETTER:
 * Enforces a single, shared Mongoose connection pool across the entire process
 * using a private static instance and in-flight connection promise caching.
 */
class Database {
  /** @type {Database | null} */
  static #instance = null;

  /** @type {symbol} Private constructor guard token */
  static #constructToken = Symbol('DatabaseSingletonToken');

  /** @type {Promise<typeof mongoose> | null} */
  #connectionPromise = null;

  /** @type {boolean} */
  #listenersRegistered = false;

  /**
   * Private-enforced constructor. Callers must use Database.getInstance().
   * @param {symbol} token
   */
  constructor(token) {
    if (token !== Database.#constructToken) {
      throw new Error('Database is a Singleton. Use Database.getInstance() instead.');
    }
  }

  /**
   * Returns the single global instance of Database.
   * @returns {Database}
   */
  static getInstance() {
    if (!Database.#instance) {
      Database.#instance = new Database(Database.#constructToken);
    }
    return Database.#instance;
  }

  /**
   * Connects to MongoDB using connection pooling and promise deduplication.
   * Concurrent callers share the same in-flight connection Promise.
   *
   * @param {string} [uri] - Optional MongoDB URI (defaults to env.MONGODB_URI)
   * @returns {Promise<typeof mongoose>}
   */
  async connect(uri = env.MONGODB_URI) {
    // 1 = connected in Mongoose readyState
    if (mongoose.connection.readyState === 1) {
      return mongoose;
    }

    if (this.#connectionPromise) {
      return this.#connectionPromise;
    }

    if (!uri || typeof uri !== 'string' || !uri.trim()) {
      throw new Error('MONGODB_URI environment variable is not configured.');
    }

    this.#registerEventListeners();

    // Enforce strictQuery to prevent unexpected filter coercion
    mongoose.set('strictQuery', true);

    this.#connectionPromise = mongoose
      .connect(uri.trim(), {
        maxPoolSize: 10,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      })
      .then((conn) => {
        return conn;
      })
      .catch((error) => {
        // Reset promise so subsequent retries can attempt reconnection
        this.#connectionPromise = null;
        throw error;
      });

    return this.#connectionPromise;
  }

  /**
   * Gracefully closes the Mongoose connection pool (e.g., on SIGTERM/SIGINT).
   * @returns {Promise<void>}
   */
  async disconnect() {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    this.#connectionPromise = null;
  }

  /**
   * Returns current connection health state without exposing credentials.
   * @returns {{ readyState: number, isConnected: boolean }}
   */
  getStatus() {
    return {
      readyState: mongoose.connection.readyState,
      isConnected: mongoose.connection.readyState === 1,
    };
  }

  /**
   * Registers Mongoose connection lifecycle observers once.
   */
  #registerEventListeners() {
    if (this.#listenersRegistered) return;
    this.#listenersRegistered = true;

    mongoose.connection.on('connected', () => {
      console.info('[Database] MongoDB connection pool established.');
    });

    mongoose.connection.on('error', (err) => {
      console.error('[Database] MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      this.#connectionPromise = null;
      console.warn('[Database] MongoDB connection pool disconnected.');
    });
  }
}

export default Database;
