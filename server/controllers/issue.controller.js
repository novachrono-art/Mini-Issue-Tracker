import IssueService from '../services/issue.service.js';

/**
 * IssueController Class
 * -----------------------------------------------------------------------------
 * Layer: Controller Layer (HTTP Request / Response Translation)
 *
 * WHY NEEDED:
 * Isolates Express parameter extraction (`req.params.id`, `req.query`,
 * `req.body`) and HTTP status codes from domain logic in IssueService.
 *
 * WHY BETTER:
 * Every endpoint passes `req.user.id` (verified by AuthMiddleware) rather than
 * accepting any user identifier from the client body, preventing IDOR.
 */
class IssueController {
  /**
   * @param {IssueService} [issueService]
   */
  constructor(issueService = new IssueService()) {
    this.issueService = issueService;
  }

  /**
   * POST /api/issues
   */
  createIssue = async (req, res) => {
    const issue = await this.issueService.createIssue(req.user.id, req.body ?? {});

    res.status(201).json({
      success: true,
      message: 'Issue created successfully.',
      data: { issue },
    });
  };

  /**
   * GET /api/issues?search=...&status=...&priority=...
   */
  getIssues = async (req, res) => {
    const { search, status, priority } = req.query ?? {};
    const issues = await this.issueService.getUserIssues(req.user.id, {
      search,
      status,
      priority,
    });

    res.status(200).json({
      success: true,
      count: issues.length,
      data: { issues },
    });
  };

  /**
   * GET /api/issues/:id
   */
  getIssueById = async (req, res) => {
    const issue = await this.issueService.getIssueById(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      data: { issue },
    });
  };

  /**
   * PUT /api/issues/:id
   */
  updateIssue = async (req, res) => {
    const issue = await this.issueService.updateIssue(
      req.params.id,
      req.user.id,
      req.body ?? {}
    );

    res.status(200).json({
      success: true,
      message: 'Issue updated successfully.',
      data: { issue },
    });
  };

  /**
   * DELETE /api/issues/:id
   */
  deleteIssue = async (req, res) => {
    const issue = await this.issueService.deleteIssue(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      message: 'Issue deleted successfully.',
      data: { issue },
    });
  };
}

export default IssueController;
