/**
 * ApiError (Frontend Transport Error)
 * Standardizes HTTP error payloads returned from the Express AppError middleware.
 */
export class ApiClientError extends Error {
  constructor(message, statusCode = 500, errorCode = 'REQUEST_FAILED') {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

/**
 * ApiClient Singleton Class
 * -----------------------------------------------------------------------------
 * Pattern: Singleton + Interceptor Facade
 *
 * WHY NEEDED:
 * Repeating `fetch` options (`credentials: 'include'`, JSON headers, error
 * parsing) across React components creates brittle, duplicated network code.
 *
 * WHY BETTER:
 * Centralizes HttpOnly cookie transport (`credentials: 'include'`), CSRF custom
 * headers (`X-Requested-With`), and uniform response/401 interception in one
 * testable singleton service.
 */
class ApiClient {
  static #instance = null;
  static #constructToken = Symbol('ApiClientSingletonToken');

  #baseUrl;
  #unauthorizedHandlers = new Set();

  constructor(token, baseUrl = import.meta.env.VITE_API_URL || '/api') {
    if (token !== ApiClient.#constructToken) {
      throw new Error('ApiClient is a Singleton. Use ApiClient.getInstance() instead.');
    }
    this.#baseUrl = baseUrl.replace(/\/+$/, '');
  }

  static getInstance() {
    if (!ApiClient.#instance) {
      ApiClient.#instance = new ApiClient(ApiClient.#constructToken);
    }
    return ApiClient.#instance;
  }

  /**
   * Registers a callback invoked when any protected endpoint returns 401.
   * Returns an unsubscribe function.
   */
  onUnauthorized(handler) {
    if (typeof handler !== 'function') return () => {};
    this.#unauthorizedHandlers.add(handler);
    return () => {
      this.#unauthorizedHandlers.delete(handler);
    };
  }

  /**
   * Core HTTP request method with response interceptor and credentials: 'include'.
   */
  async request(path, options = {}) {
    const {
      method = 'GET',
      body,
      params,
      headers = {},
      skipUnauthorizedHook = false,
      signal,
    } = options;

    const url = this.#buildUrl(path, params);

    const requestHeaders = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...headers,
    };

    const fetchOptions = {
      method,
      credentials: 'include', // Equivalent to Axios `withCredentials: true` for HttpOnly cookies
      headers: requestHeaders,
      signal,
    };

    if (body !== undefined) {
      fetchOptions.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(url, fetchOptions);
    } catch (networkError) {
      if (networkError?.name === 'AbortError') {
        throw networkError;
      }
      throw new ApiClientError(
        'Unable to reach the server. Please verify your connection and try again.',
        0,
        'NETWORK_ERROR'
      );
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      if (response.status === 401 && !skipUnauthorizedHook) {
        this.#unauthorizedHandlers.forEach((cb) => cb());
      }

      const message =
        payload?.message ||
        (response.status === 503
          ? 'Database service is currently unavailable.'
          : `Request failed with status ${response.status}.`);

      throw new ApiClientError(
        message,
        response.status,
        payload?.errorCode || 'API_ERROR'
      );
    }

    return payload;
  }

  #buildUrl(path, params) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const fullPath = `${this.#baseUrl}${cleanPath}`;

    if (!params || typeof params !== 'object') {
      return fullPath;
    }

    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        searchParams.set(key, String(value).trim());
      }
    });

    const queryString = searchParams.toString();
    return queryString ? `${fullPath}?${queryString}` : fullPath;
  }

  // ---------------------------------------------------------------------------
  // Auth Endpoints
  // ---------------------------------------------------------------------------

  register(credentials) {
    return this.request('/auth/register', {
      method: 'POST',
      body: credentials,
      skipUnauthorizedHook: true,
    });
  }

  login(credentials) {
    return this.request('/auth/login', {
      method: 'POST',
      body: credentials,
      skipUnauthorizedHook: true,
    });
  }

  logout() {
    return this.request('/auth/logout', {
      method: 'POST',
      skipUnauthorizedHook: true,
    });
  }

  getMe() {
    return this.request('/auth/me', {
      method: 'GET',
      skipUnauthorizedHook: true,
    });
  }

  // ---------------------------------------------------------------------------
  // Issue Endpoints
  // ---------------------------------------------------------------------------

  getIssues(filters = {}, signal) {
    return this.request('/issues', {
      method: 'GET',
      params: filters,
      signal,
    });
  }

  getIssueById(id) {
    return this.request(`/issues/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  }

  createIssue(issueData) {
    return this.request('/issues', {
      method: 'POST',
      body: issueData,
    });
  }

  updateIssue(id, issueData) {
    return this.request(`/issues/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: issueData,
    });
  }

  deleteIssue(id) {
    return this.request(`/issues/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }
}

export const apiClient = ApiClient.getInstance();
export default ApiClient;
