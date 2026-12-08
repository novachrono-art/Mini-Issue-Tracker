import env from './config/env.js';
import Database from './config/db.js';
import createApp from './app.js';

/**
 * Backend Server Entry Point
 * -----------------------------------------------------------------------------
 * Establishes the Singleton MongoDB connection pool before accepting HTTP
 * traffic, and registers graceful shutdown handlers for SIGINT/SIGTERM.
 */
async function bootstrap() {
  const db = Database.getInstance();
  await db.connect(env.MONGODB_URI);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.info(`[Server] Mini Issue Tracker API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal) => {
    console.info(`[Server] Received ${signal}. Closing HTTP server and DB pool...`);
    server.close(async () => {
      await db.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('[Server] Fatal startup error:', error.message);
  process.exit(1);
});
