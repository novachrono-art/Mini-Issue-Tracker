# Project Prompts History — Mini Issue Tracker

This file records all user prompts given across the 3-step build of the **Mini Issue Tracker** application.

---

## Prompt 1 — Architecture & Step 1 of 3: Backend Core & Auth Module

> Act as a Principal Software Architect and Senior Full-Stack Engineer. We are building a production-grade "Mini Issue Tracker" using the [MERN Stack (MongoDB, Express, React, Node.js) / Next.js App Router with MongoDB].
>
> Instead of writing procedural boilerplate code, you must strictly apply Object-Oriented Programming (OOP) principles and System Design best practices for scalability, maintainability, and efficiency.
>
> ### 1. ARCHITECTURAL & OOP REQUIREMENTS (WHAT, WHY NEEDED, WHY BETTER)
>
> A. Layered N-Tier Architecture (Controller -> Service -> Repository Pattern)
> - WHAT: Implement separate ES6 Classes for Controllers (HTTP handling), Services (Business logic & ownership authorization), and Repositories (Mongoose DB queries).
> - WHY NEEDED: Standard CRUD apps mix HTTP requests, business rules, and DB queries in one function, creating tightly coupled "spaghetti code."
> - WHY BETTER: Enforces the Single Responsibility Principle (SRP) and Separation of Concerns. It makes the codebase maintainable, scalable, and allows Services to be unit-tested independently of the database.
>
> B. OOP Inheritance & Polymorphism (`BaseRepository` & Custom `AppError` Hierarchy)
> - WHAT:
>   1. Create a `BaseRepository` class encapsulating common Mongoose methods (`create`, `findById`, `findOne`, `update`, `delete`). `UserRepository` and `IssueRepository` must inherit (`extends`) from `BaseRepository`.
>   2. Create a custom `AppError` class extending the native `Error` class, with subclasses or static factory methods (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`) handled by a centralized `ErrorMiddleware` class.
> - WHY NEEDED: Prevents repetitive CRUD boilerplate and inconsistent try-catch error responses across endpoints.
> - WHY BETTER: Follows the DRY (Don't Repeat Yourself) and Open/Closed Principles, ensuring uniform API error contracts across the system.
>
> C. Singleton Pattern for Database Connection
> - WHAT: Wrap the Mongoose connection inside a `Database` class using the Singleton pattern (`Database.getInstance()`).
> - WHY NEEDED: Prevents multiple accidental DB connections or connection pool exhaustion during high traffic or hot-reloads.
> - WHY BETTER: Guarantees memory efficiency and optimal connection pooling.
>
> D. Database Indexing for Query Efficiency (System Design)
> - WHAT: Define a MongoDB Compound Index on `{ userId: 1, status: 1, priority: 1, createdAt: -1 }` and a text/regex-optimized index on `title` in the Issue Schema.
> - WHY NEEDED: The app requires searching by title and filtering by status/priority per user. Without indexes, MongoDB performs a full Collection Scan (COLLSCAN) on every filter request.
> - WHY BETTER: Reduces query time complexity from O(N) to O(log N) using B-Tree indexing, allowing the app to scale to millions of issues with sub-millisecond read latency.
>
> E. Stateless Authentication with HTTP-Only Cookies & RBAC/Ownership Guards
> - WHAT: Use JWT stored in `HttpOnly`, `SameSite=Strict`, `Secure` cookies, combined with `bcrypt` password hashing (encapsulated in the User model/service). Enforce strict ownership checks (`issue.userId === req.user.id`) at the Service/Repository query level.
> - WHY NEEDED: Storing JWTs in `localStorage` exposes the app to XSS (Cross-Site Scripting) token theft. Failing to scope queries by `userId` causes IDOR (Insecure Direct Object Reference) vulnerabilities.
> - WHY BETTER: Mitigates XSS and IDOR attacks at the architectural level.
>
> ---
>
> ### 2. FUNCTIONAL REQUIREMENTS
> 1. User Auth: Register (name, email, password), Login, Logout, Get Current User (`/me`).
> 2. Issue Management: Create, Read, Update, Delete (CRUD) issues with fields: `title`, `description`, `priority` ('Low', 'Medium', 'High'), `status` ('Open', 'In Progress', 'Resolved'), and `userId` (owner).
> 3. Search & Filter: Backend query support for searching by `title` (case-insensitive) and filtering by `status` and `priority`.
> 4. Authorization: Users can ONLY view, update, or delete their own issues.
>
> ---
>
> ### 3. CURRENT TASK (STEP 1 OF 3): BACKEND CORE & AUTH MODULE
> Do NOT generate the frontend yet. First, provide the complete, production-ready code for:
> 1. Project Folder Structure.
> 2. `Database` Singleton Class (`config/db.js`).
> 3. Custom `AppError` Class & Global Error Handler Middleware (`utils/AppError.js`, `middlewares/error.middleware.js`).
> 4. `BaseRepository` Class (`repositories/base.repository.js`).
> 5. User Model, `UserRepository`, `AuthService`, `AuthController`, `AuthMiddleware` (JWT via HTTP-only cookie), and Auth Routes.
>
> Write clean, well-commented code explaining the OOP and System Design choices inline.

---

## Prompt 2 — Environment Variables & Fallbacks for Step 1

> Use standard local development environment variables with fallbacks:
>
> - MONGODB_URI: process.env.MONGODB_URI || "mongodb://localhost:27017/issue_tracker"
> - CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || "http://localhost:5173"
> - PORT: process.env.PORT || 5000
> - JWT_SECRET: process.env.JWT_SECRET || "super_secret_jwt_key_development_only_12345"
> - JWT_EXPIRES_IN: "7d"
> - NODE_ENV: "development"
>
> Please proceed immediately with generating the complete code for Step 1 (Folder structure, Database Singleton, AppError hierarchy, BaseRepository, User Model, UserRepository, AuthService, AuthController, AuthMiddleware, and AuthRoutes).

---

## Prompt 3 — Step 2 of 3: Issue Management Module & Server Entry Point

> Proceed with Step 2 of 3: The Issue Management Module and Server Entry Point.
>
> Please generate the complete, production-ready code for:
>
> 1. `models/issue.model.js` (Issue Mongoose Model):
>    - Fields: `title` (String, required, trimmed, maxLength: 150), `description` (String, required, trimmed), `priority` (enum: ['Low', 'Medium', 'High'], default: 'Medium'), `status` (enum: ['Open', 'In Progress', 'Resolved'], default: 'Open'), `userId` (ObjectId ref to 'User', required, indexed).
>    - System Design Requirement: Add a Compound Index on `{ userId: 1, status: 1, priority: 1, createdAt: -1 }` for O(log N) query scalability.
>
> 2. `repositories/issue.repository.js` (IssueRepository Class):
>    - Must `extend BaseRepository`.
>    - Implement `findByUserWithFilters(userId, { search, status, priority })`:
>      - Strictly scope by `userId` to prevent IDOR (Insecure Direct Object Reference).
>      - Support case-insensitive regex search on `title` (escape regex special characters to prevent ReDoS attacks).
>      - Support exact match filtering for `status` and `priority` if provided.
>      - Sort by `createdAt: -1`.
>    - Implement atomic ownership-scoped methods: `updateByIdAndUser(issueId, userId, updateData)` using `findOneAndUpdate({ _id: issueId, userId }, updateData, { new: true, runValidators: true })` and `deleteByIdAndUser(issueId, userId)` using `findOneAndDelete({ _id: issueId, userId })`. Explain in comments why single-query atomic ownership operations are superior to two-step find-then-update queries (prevents TOCTOU race conditions and cuts DB round-trips by 50%).
>
> 3. `services/issue.service.js` (IssueService Class):
>    - Use Dependency Injection in constructor.
>    - Validate inputs (title, description, valid enums for priority/status).
>    - Throw `NotFoundError` (404) if an issue ID doesn't exist or doesn't belong to the logged-in user during get/update/delete.
>
> 4. `controllers/issue.controller.js` (IssueController Class) & `routes/issue.routes.js`:
>    - Protect all issue routes using the `AuthMiddleware`.
>    - Endpoints: `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `DELETE /:id`.
>
> 5. `server.js` (or `app.js`) & `package.json`:
>    - Wire up Express, CORS (`credentials: true`, origin from `env.js`), `cookie-parser`, `express.json()`, Auth routes (`/api/auth`), Issue routes (`/api/issues`), 404 handler, Global Error Middleware, and `Database.getInstance().connect()`.
>    - Provide the complete backend `package.json` with all required dependencies and scripts.

---

## Prompt 4 — Step 3 of 3 (Initial): Frontend Architecture

> Now proceed to STEP 3 OF 3: THE FRONTEND ARCHITECTURE.
>
> Build a clean, modular, and responsive frontend using React (and Tailwind CSS for rapid styling) that communicates with our backend using `credentials: 'include'` (for HTTP-only cookies).
>
> Apply the following Frontend System Design & Efficiency Principles:
> 1. Centralized API Client Singleton (`api/client.js`):
>    - WHAT: An encapsulated Axios/Fetch wrapper class configured with `withCredentials: true` and centralized response interceptors.
>    - WHY BETTER: Avoids repeating headers/cookie configs and standardizes error extraction across the UI.
> 2. Debounced Search Input (`hooks/useDebounce.js`):
>    - WHAT: Delay firing the search API call by 300ms while the user types in the search bar.
>    - WHY NEEDED: Firing an API query on every keystroke causes unnecessary network congestion and database load.
>    - WHY BETTER: Reduces backend API calls and DB reads by ~80%, improving system efficiency.
> 3. Custom Hooks & Context (`context/AuthContext.jsx`):
>    - Separate UI rendering from state and API logic.
>
> Provide the complete code for:
> 1. `api/client.js` (API service class).
> 2. `context/AuthContext.jsx` & Protected Route wrapper.
> 3. `hooks/useDebounce.js`.
> 4. `pages/LoginRegister.jsx` (Unified or toggleable Login/Register view with validation).
> 5. `pages/Dashboard.jsx` (Includes: Create/Edit Issue Modal or Form, Search input with debounce, Status & Priority filter dropdowns, Issue List with status/priority badges, and Delete with confirmation dialog).

---

## Prompt 5 — Runtime Error Fixes (MongoDB & Vite Client WebSocket)

> Fix the errors in the app:
> - `[Database] MongoDB connection error: connect ECONNREFUSED 127.0.0.1:27017`
> - `createWebSocketModuleRunnerTransport/connect/</<@/@vite/client:234:30`

---

## Prompt 6 — Step 3 of 3 (Final): React Frontend Application & Submission `README.md`

> Proceed with Step 3 of 3: The React Frontend Application & Submission README.
>
> Build the complete, modular React (Vite) frontend that integrates seamlessly with the Step 1 & Step 2 backend.
>
> ### 1. FRONTEND ARCHITECTURE & TECHNICAL REQUIREMENTS:
> 1. Centralized API Client Singleton (`src/api/client.js`):
>    - Encapsulate `fetch` or `axios` inside an OOP `ApiClient` Singleton class.
>    - CRITICAL: Configure all requests with `credentials: 'include'` (for HTTP-Only JWT cookies) and headers `'Content-Type': 'application/json'` and `'X-Requested-With': 'XMLHttpRequest'` (to satisfy our backend CSRF/Origin safeguard).
> 2. Custom Debounce Hook (`src/hooks/useDebounce.js`):
>    - Delay search query API calls by 300ms to prevent unnecessary backend load on every keystroke.
> 3. Auth Context & Protected Routes (`src/context/AuthContext.jsx`):
>    - Manage `user`, `loading`, `login`, `register`, `logout`, and initial `/api/auth/me` session verification.
>    - Protect the Dashboard view so unauthenticated users are redirected to Login/Register.
> 4. Pages & Components:
>    - Auth View (`src/pages/AuthPage.jsx`): Toggle between Login and Register (Name, Email, Password) with client-side validation and error display.
>    - Dashboard View (`src/pages/Dashboard.jsx`):
>      - Header with logged-in user's name and Logout button.
>      - Search bar (by title) + Status filter dropdown (`All`, `Open`, `In Progress`, `Resolved`) + Priority filter dropdown (`All`, `Low`, `Medium`, `High`).
>      - Create / Edit Issue Form or Modal (`Title`, `Description`, `Priority`: Low/Medium/High, `Status`: Open/In Progress/Resolved).
>      - Issue List displaying cards/rows with color-coded Priority and Status badges, Edit button, and Delete button.
>      - Delete Confirmation check (e.g., confirmation modal or `window.confirm`) before deleting an issue.
> 5. Frontend Configuration:
>    - Provide `package.json`, `vite.config.js` (running on port 5173), `App.jsx`, `main.jsx`, and clean CSS/Tailwind styling.
>
> ### 2. SUBMISSION DOCUMENTATION (`README.md`):
> Also generate a comprehensive `README.md` file that includes:
> 1. Setup & Run Instructions (Backend & Frontend).
> 2. Architecture Overview (OOP N-Tier Pattern, Singleton DB, BaseRepository Inheritance, Compound Indexing).
> 3. Record of Important Prompts Used.
> 4. 3 Detailed Test Cases Performed (TC-01: Auth & HttpOnly Cookie Security, TC-02: Cross-User Authorization / IDOR Prevention, TC-03: Compound Search & Filtering).
> 5. Explanation of 1 Bug/Improvement Identified in AI-Generated Code: Explain how replacing a standard two-step `findById` + `findByIdAndUpdate` ownership check with an atomic compound query `findOneAndUpdate({ _id: issueId, userId })` and escaping regex characters in title search fixed TOCTOU race conditions, prevented ReDoS vulnerabilities, and reduced database round-trips by 50%.

---

## Prompt 7 — Generate `prompt.md`

> make a prompt.md in this having all given prompt
