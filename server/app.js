import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import defaultAuthRoutes from './routes/auth.routes.js';
import defaultIssueRoutes from './routes/issue.routes.js';
import ErrorMiddleware from './middlewares/error.middleware.js';
import { ForbiddenError } from './utils/AppError.js';

/**
 * Express Application Factory
 * -----------------------------------------------------------------------------
 * Configures security middlewares, strict credentialed CORS, cookie parsing,
 * bounded JSON body parsing, domain routers, and centralized error handling.
 * Keeping `createApp()` separate from `server.js` also allows integration
 * testing via supertest without binding a TCP port.
 *
 * @param {{
 *   mountErrorHandler?: boolean,
 *   dbGuardMiddleware?: import('express').RequestHandler | null,
 *   authRouter?: import('express').Router,
 *   issueRouter?: import('express').Router
 * }} [options]
 * @returns {import('express').Express}
 */
export function createApp({
  mountErrorHandler = true,
  dbGuardMiddleware = null,
  authRouter = defaultAuthRoutes,
  issueRouter = defaultIssueRoutes,
} = {}) {
  const app = express();

  // Respect reverse-proxy headers (X-Forwarded-Proto / X-Forwarded-Host)
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const allowedOrigins = new Set(
    [env.CLIENT_ORIGIN, process.env.APP_URL]
      .filter((origin) => typeof origin === 'string' && origin.trim().length > 0)
      .map((origin) => origin.trim().toLowerCase())
  );

  app.use(
    cors((req, callback) => {
      const originHeader = req.headers.origin;
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();

      // Non-browser or same-origin requests without Origin header
      if (!originHeader) {
        return callback(null, { origin: false, credentials: true });
      }

      let isAllowed = allowedOrigins.has(originHeader.toLowerCase());
      if (!isAllowed && expectedHost) {
        try {
          isAllowed = new URL(originHeader).host.toLowerCase() === expectedHost;
        } catch {
          isAllowed = false;
        }
      }

      if (!isAllowed) {
        return callback(
          new ForbiddenError('Origin is not permitted by CORS policy.', 'CORS_FORBIDDEN')
        );
      }

      return callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'X-Requested-With'],
      });
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ success: true, status: 'ok' });
  });

  if (dbGuardMiddleware) {
    app.use('/api/auth', dbGuardMiddleware);
    app.use('/api/issues', dbGuardMiddleware);
  }

  app.use('/api/auth', authRouter);
  app.use('/api/issues', issueRouter);

  // Scoped /api 404 handler so frontend SPA routes fall through to Vite/static
  app.use('/api', ErrorMiddleware.notFound);

  if (mountErrorHandler) {
    app.use(ErrorMiddleware.notFound);
    app.use(ErrorMiddleware.handle);
  }

  return app;
}

export default createApp;
