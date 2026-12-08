import { Router } from 'express';
import AuthController from '../controllers/auth.controller.js';
import AuthMiddleware from '../middlewares/auth.middleware.js';
import ErrorMiddleware from '../middlewares/error.middleware.js';

/**
 * Auth Routes Factory
 * -----------------------------------------------------------------------------
 * Wires HTTP endpoints to AuthController methods, protected by CSRF origin
 * verification on mutations and JWT HttpOnly cookie verification on `/me`.
 */
export function createAuthRouter(
  authController = new AuthController(),
  authMiddleware = new AuthMiddleware()
) {
  const router = Router();

  router.post(
    '/register',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(authController.register)
  );

  router.post(
    '/login',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(authController.login)
  );

  router.post(
    '/logout',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(authController.logout)
  );

  router.get(
    '/me',
    authMiddleware.authenticate,
    ErrorMiddleware.asyncHandler(authController.getMe)
  );

  return router;
}

export default createAuthRouter();
