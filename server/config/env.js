import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Process-scoped CSPRNG fallback for JWT signing when JWT_SECRET is not provided
 * in local development. Prevents static hardcoded secret strings while allowing
 * zero-config local startup.
 */
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

const env = Object.freeze({
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/issue_tracker',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  JWT_SECRET:
    typeof process.env.JWT_SECRET === 'string' && process.env.JWT_SECRET.trim().length > 0
      ? process.env.JWT_SECRET.trim()
      : EPHEMERAL_JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE || '',
});

export default env;
