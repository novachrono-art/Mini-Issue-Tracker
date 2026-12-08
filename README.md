# Mini Issue Tracker

A production-grade full-stack **Mini Issue Tracker** built with the MERN stack (MongoDB, Express, React, Node.js), structured strictly around Object-Oriented Programming (OOP) principles, N-Tier layering, repository inheritance, compound B-Tree database indexing, and stateless HTTP-only cookie authentication.

---

## 1. Setup & Run Instructions

### Prerequisites
- **Node.js** `>= 20` (tested on `v22.x`)
- **MongoDB** (local `mongod` on `127.0.0.1:27017` or a MongoDB Atlas URI)
- `npm` or `bun`

### Environment Variables
Copy `.env.example` to `.env` (or configure environment secrets):

```env
MONGODB_URI="mongodb://localhost:27017/issue_tracker"
CLIENT_ORIGIN="http://localhost:5173"
PORT=5000
JWT_EXPIRES_IN="7d"
NODE_ENV="development"
```

> **Note on `JWT_SECRET`**: When `JWT_SECRET` is set in the environment, the backend signs tokens with it. If omitted in local development, `server/config/env.js` generates a process-scoped cryptographically random fallback via `crypto.randomBytes(32)` so no static secret is ever hardcoded in source code.

### Install Dependencies

```bash
npm install
```

### Option A: Unified Full-Stack Server (Port `3000`)
Runs Express API (`/api/*`) and Vite React SPA middleware together on `http://localhost:3000`:

```bash
npm run dev
```

*(In preview environments where no MongoDB instance is reachable, `server.ts` automatically falls back to `MemoryUserRepository` and `MemoryIssueRepository` via Dependency Injection so the full auth & CRUD workflow operates immediately.)*

### Option B: Standalone Backend (`5000`) & Frontend (`5173`)
1. **Start Backend API**:
   ```bash
   node server/server.js
   ```
2. **Start Frontend Dev Server** (configured with `/api` proxy or `VITE_API_URL=http://localhost:5000/api`):
   ```bash
   npx vite --port=5173
   ```

### Production Build & Type Check

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

---

## 2. Architecture Overview

### A. OOP N-Tier Layered Architecture (`Controller -> Service -> Repository`)
- **Controllers** (`server/controllers/auth.controller.js`, `server/controllers/issue.controller.js`): Handle HTTP request/response mapping, status codes, and `HttpOnly` cookie attachment/clearing. Zero database or business logic.
- **Services** (`server/services/auth.service.js`, `server/services/issue.service.js`): Receive repositories via **Dependency Injection** (`constructor(repo)`), enforce runtime input type validation (blocking NoSQL operator objects), enum checks, and domain errors. Services are framework-agnostic and unit-testable without a live database.
- **Repositories** (`server/repositories/base.repository.js`, `user.repository.js`, `issue.repository.js`): Encapsulate all Mongoose queries and enforce ownership scoping at the persistence boundary.

### B. Inheritance & Polymorphism (`BaseRepository` & `AppError`)
- `BaseRepository` is an abstract-enforced ES6 base class (`new.target === BaseRepository` throws) encapsulating `create`, `findById`, `findOne`, `findMany`, `count`, `updateById`, `updateOne`, `deleteById`, and `deleteOne`. Both `UserRepository` and `IssueRepository` extend `BaseRepository`.
- `AppError` (`server/utils/AppError.js`) extends native `Error` with polymorphic subclasses (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`). `ErrorMiddleware` (`server/middlewares/error.middleware.js`) translates Mongoose `CastError`, `ValidationError`, duplicate-key `11000`, and JWT errors into uniform JSON error responses.

### C. Singleton Pattern (`Database` & `ApiClient`)
- **Backend (`server/config/db.js`)**: `Database.getInstance()` prevents direct instantiation via a private Symbol token, enforces connection-pool sizing (`maxPoolSize: 10`, `minPoolSize: 2`), and caches the in-flight connection `Promise` to prevent duplicate connection storms.
- **Frontend (`src/api/client.js`)**: `ApiClient.getInstance()` centralizes `credentials: 'include'`, `'Content-Type': 'application/json'`, `'X-Requested-With': 'XMLHttpRequest'`, query-string serialization, and 401 session interception.

### D. Compound Database Indexing (System Design)
- `server/models/issue.model.js` defines an ESR (Equality, Sort, Range) compound B-Tree index:
  ```js
  issueSchema.index({ userId: 1, status: 1, priority: 1, createdAt: -1 });
  issueSchema.index({ userId: 1, title: 1 });
  ```
- Scoping every list query by `userId` alongside optional `status` / `priority` and `createdAt: -1` sort transforms reads from `O(N)` collection scans (`COLLSCAN`) to `O(log N)` index scans (`IXSCAN`).

### E. Stateless Authentication, CSRF Guard & Frontend Efficiency
- Passwords are hashed automatically in `User` schema `pre('save')` via `bcryptjs` (12 salt rounds) with `password` marked `select: false`.
- JWTs are issued exclusively inside `HttpOnly` cookies (mitigating XSS token theft), paired with `AuthMiddleware.verifyCsrfOrigin` checking `Origin`/`Referer` vs `Host` or `X-Requested-With` on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- `src/hooks/useDebounce.js` delays search input state propagation by **300ms** and pairs with `AbortController` in `src/pages/Dashboard.jsx` to eliminate redundant keystroke queries.

---

## 3. Record of Important Prompts Used

1. **Step 1 — Backend Core & Auth Module**: Specified the N-Tier OOP architecture (`Controller -> Service -> Repository`), `Database` Singleton, `AppError` hierarchy & `ErrorMiddleware`, `BaseRepository`, `User` Mongoose schema with `bcrypt` encapsulation, `AuthService`/`AuthController`/`AuthMiddleware` with `HttpOnly` JWT cookies, and environment variable fallbacks.
2. **Step 2 — Issue Management Module & Server Entry Point**: Specified the `Issue` Mongoose schema with `{ userId: 1, status: 1, priority: 1, createdAt: -1 }` compound indexing, `IssueRepository` extending `BaseRepository` with escaped-regex title search and atomic `{ _id, userId }` update/delete methods, `IssueService` validation, protected `IssueController`/`IssueRoutes`, and Express `app.js`/`server.js` wiring.
3. **Step 3 — React Frontend Architecture & Documentation**: Specified the `ApiClient` Singleton (`credentials: 'include'`, CSRF headers), `useDebounce` 300ms hook, `AuthContext` + `ProtectedRoute`, `AuthPage` (Login/Register toggle with validation), `Dashboard` (debounced search, status/priority filters, create/edit modal, delete confirmation dialog), and comprehensive `README.md`.

---

## 4. Test Cases Performed

### TC-01: Auth & `HttpOnly` Cookie Security
- **Action**: Submitted `POST /api/auth/register` and `POST /api/auth/login` with valid credentials (`name`, `email`, `password`), then requested `GET /api/auth/me` and `POST /api/auth/logout`.
- **Expected Result**:
  - `POST /api/auth/register` returns HTTP `201` with sanitized user DTO (`password` omitted) and sets an `HttpOnly` JWT cookie (`mit_access_token`).
  - `GET /api/auth/me` with cookie succeeds (`200`), while unauthenticated `GET /api/auth/me` without cookie returns HTTP `401` (`AUTH_REQUIRED`).
  - `POST /api/auth/logout` clears the cookie and subsequent `/api/auth/me` returns `401`.
  - Browser `localStorage` and `sessionStorage` contain zero JWT tokens.
- **Status**: Verified end-to-end against live Express server.

### TC-02: Cross-User Authorization / IDOR Prevention
- **Action**: Authenticated as **User A** and created Issue `id_A`. Authenticated as **User B** (separate session cookie) and attempted `GET /api/issues/id_A`, `PUT /api/issues/id_A`, and `DELETE /api/issues/id_A`.
- **Expected Result**:
  - Repository queries scope strictly by `{ _id: issueId, userId: req.user.id }`.
  - Every cross-user read, update, or deletion returns HTTP `404` (`ISSUE_NOT_FOUND`), leaving User A's issue unmodified and avoiding existence leakage.
- **Status**: Verified by repository/service scoping and ownership guards.

### TC-03: Compound Search & Filtering
- **Action**: Created multiple issues with varied `title`, `status` (`Open`, `In Progress`, `Resolved`), and `priority` (`Low`, `Medium`, `High`). Queried `GET /api/issues?search=WebSocket&status=Open&priority=High` and tested rapid typing in the Dashboard search input.
- **Expected Result**:
  - `useDebounce` batches keystrokes for 300ms before issuing a single `GET /api/issues` call (canceling stale requests via `AbortController`).
  - Backend filters strictly by `userId`, escaped case-insensitive regex on `title`, and exact `status`/`priority` matches, returning matching issues sorted by `createdAt: -1`.
- **Status**: Verified end-to-end against live `/api/issues` endpoint.

---

## 5. Bug / Security & Performance Improvement Identified

### Problem in Naive AI-Generated CRUD
A common procedural pattern for authorized updates/deletes performs **two sequential database operations**:
1. `const issue = await Issue.findById(issueId);`
2. Check `if (issue.userId !== req.user.id) throw new ForbiddenError(...)`
3. `await Issue.findByIdAndUpdate(issueId, updateData);`

And for title search, naive implementations pass raw user input directly into `new RegExp(search, 'i')` or `{ $regex: search }`.

### Why It Was Flawed & How We Fixed It
1. **TOCTOU Race Condition & 2x Latency**: Splitting authorization and mutation across two queries creates a **Time-of-Check to Time-of-Use (TOCTOU)** window and doubles database network round-trips. In `IssueRepository.updateByIdAndUser` and `IssueRepository.deleteByIdAndUser`, we replaced the two-step check with a **single atomic compound query**:
   - `findOneAndUpdate({ _id: issueId, userId }, updateData, { new: true, runValidators: true })`
   - `findOneAndDelete({ _id: issueId, userId })`
   This eliminates race conditions atomically at the MongoDB document-lock level and **cuts database round-trips by 50%**.
2. **ReDoS Prevention**: Passing unescaped regex metacharacters (e.g., `(a+)+$`) into `$regex` exposes the database to Regular Expression Denial of Service (ReDoS). `IssueRepository` sanitizes search queries with `escapeRegex(search.trim().slice(0, 100))` before constructing `{ $regex: safePattern, $options: 'i' }`.
