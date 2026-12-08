import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import env from './server/config/env.js';
import Database from './server/config/db.js';
import createApp from './server/app.js';
import ErrorMiddleware from './server/middlewares/error.middleware.js';
import AuthService from './server/services/auth.service.js';
import AuthController from './server/controllers/auth.controller.js';
import AuthMiddleware from './server/middlewares/auth.middleware.js';
import { createAuthRouter } from './server/routes/auth.routes.js';
import IssueService from './server/services/issue.service.js';
import IssueController from './server/controllers/issue.controller.js';
import { createIssueRouter } from './server/routes/issue.routes.js';
import {
  MemoryIssueRepository,
  MemoryUserRepository,
} from './server/repositories/memory.repositories.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const NO_HMR_VITE_CLIENT_SHIM = `
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url) {
  return url;
}

export class ErrorOverlay extends HTMLElement {}
`;

/**
 * Checks whether local MongoDB port 27017 is listening before invoking Mongoose,
 * preventing noisy ECONNREFUSED stderr errors in sandboxes without mongod.
 */
function isLocalMongoReachable(timeoutMs = 300): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port: 27017 });
    const done = (result: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function resolveStorageRouters() {
  const db = Database.getInstance();
  const hasExplicitUri = Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());

  if (hasExplicitUri || (await isLocalMongoReachable())) {
    try {
      await db.connect(env.MONGODB_URI);
      return { db, usingMemoryFallback: false };
    } catch (error) {
      console.warn(`[Database] MongoDB connection failed (${(error as Error).message}). Using in-memory fallback.`);
    }
  } else {
    console.info('[Database] No MongoDB instance detected; using in-memory repositories for preview.');
  }

  const memoryUserRepo = new MemoryUserRepository();
  const memoryIssueRepo = new MemoryIssueRepository();

  const authService = new AuthService(memoryUserRepo as never);
  const authController = new AuthController(authService);
  const authMiddleware = new AuthMiddleware(authService, memoryUserRepo as never);

  const issueService = new IssueService(memoryIssueRepo as never);
  const issueController = new IssueController(issueService);

  return {
    db,
    usingMemoryFallback: true,
    authRouter: createAuthRouter(authController, authMiddleware),
    issueRouter: createIssueRouter(issueController, authMiddleware),
  };
}

async function startFullStackServer() {
  const { db, authRouter, issueRouter } = await resolveStorageRouters();

  const app = createApp({
    mountErrorHandler: false,
    authRouter,
    issueRouter,
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';

    if (hmrDisabled) {
      // Serve a WebSocket-free Vite client shim when HMR is disabled so
      // @vite/client never opens failing WebSocket connections in iframe previews.
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(NO_HMR_VITE_CLIENT_SHIM);
      });
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(ErrorMiddleware.handle);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.info(`[Server] Full-stack Mini Issue Tracker running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await db.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startFullStackServer();
