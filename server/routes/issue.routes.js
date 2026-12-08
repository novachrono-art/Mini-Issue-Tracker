import { Router } from 'express';
import IssueController from '../controllers/issue.controller.js';
import AuthMiddleware from '../middlewares/auth.middleware.js';
import ErrorMiddleware from '../middlewares/error.middleware.js';

/**
 * Issue Routes Factory
 * -----------------------------------------------------------------------------
 * Protects all `/api/issues` endpoints with JWT HttpOnly cookie verification,
 * and guards state-changing routes (POST/PUT/DELETE) with CSRF Origin checks.
 */
export function createIssueRouter(
  issueController = new IssueController(),
  authMiddleware = new AuthMiddleware()
) {
  const router = Router();

  // Require valid authenticated session for every issue route
  router.use(authMiddleware.authenticate);

  router.post(
    '/',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(issueController.createIssue)
  );

  router.get(
    '/',
    ErrorMiddleware.asyncHandler(issueController.getIssues)
  );

  router.get(
    '/:id',
    ErrorMiddleware.asyncHandler(issueController.getIssueById)
  );

  router.put(
    '/:id',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(issueController.updateIssue)
  );

  router.delete(
    '/:id',
    AuthMiddleware.verifyCsrfOrigin,
    ErrorMiddleware.asyncHandler(issueController.deleteIssue)
  );

  return router;
}

export default createIssueRouter();
