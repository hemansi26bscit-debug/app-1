# Source-Code/ — Jobora Application

Zero-dependency **Node.js + built-in SQLite (`node:sqlite`)** backend and responsive HTML/CSS/JS frontend implementing secure user registration.

## Run & Test

Requirements: Node.js `>= 22.5.0` (verified with `v27.0.0-alpha.0.3.0`).

```powershell
cd Source-Code
node src/server.js          # starts at http://127.0.0.1:3000
node --test tests/*.test.js # runs automated test suite
```

## Environment Variables

- `PORT` (default: `3000`)
- `HOST` (default: `127.0.0.1`)
- `DB_PATH` (default: `data/jobora.sqlite`, gitignored)
- `RATE_LIMIT_MAX` (default: `20` requests per window per IP per auth endpoint)
- `RATE_LIMIT_WINDOW_MS` (default: `900000` / 15 min)
- `JWT_SECRET` (minimum 32 chars; if unset, a random ephemeral secret is generated at startup)
- `JWT_EXPIRES_IN_SEC` (default: `3600` / 1 hour)
- `JWT_ISSUER` (default: `jobora-api`)
- `JWT_AUDIENCE` (default: `jobora-client`)

## API Endpoints

### `GET /api/health`
Returns `{ "status": "ok", "service": "jobora-api" }`.

### `POST /api/auth/register`
Request (`Content-Type: application/json`):
```json
{
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "phone": "+91 98765 43210",
  "password": "StrongPassword!1"
}
```

Responses:
- `201 Created`: normalized public user object (`id`, `name`, `email`, `phone`, `createdAt`) — never includes `password` or `password_hash`.
- `400 Bad Request`: invalid/missing fields with field-level `fields` map.
- `409 Conflict`: duplicate email and/or phone number (case-insensitive email, formatting-agnostic phone, enforced by DB `UNIQUE` constraints).
- `413 Payload Too Large` / `415 Unsupported Media Type` / `429 Too Many Requests`.

### `POST /api/auth/login`
Request (`Content-Type: application/json`):
```json
{
  "email": "aarav@example.com",
  "password": "StrongPassword!1"
}
```

Responses:
- `200 OK`: `{ "message": "Login successful.", "token": "<jwt>", "tokenType": "Bearer", "expiresIn": 3600, "expiresAt": "...", "user": { ... } }`.
- `400 Bad Request`: invalid email or missing password.
- `401 Unauthorized`: generic `"Invalid email or password."` (prevents user enumeration).
- `429 Too Many Requests`: rate limit exceeded.

### `GET /api/auth/me`
Header: `Authorization: Bearer <jwt>`.

Responses:
- `200 OK`: authenticated `user` and `tokenExpiresAt`.
- `401 Unauthorized`: missing, malformed, tampered, or expired JWT.

### `GET / PUT / PATCH /api/profile`
Header: `Authorization: Bearer <jwt>`.
Views or updates the authenticated user's profile (`name`, `phone`, `headline`, `location`, `skills`, `bio`). `email` is read-only. Returns `409 Conflict` if changing to another user's phone number.

### `GET / PUT / PATCH /api/users/:id/profile`
Header: `Authorization: Bearer <jwt>`.
- `GET`: returns full profile for the owner, or public-only profile (no `email`/`phone`) for another user.
- `PUT` / `PATCH`: strictly enforced ownership — returns `403 Forbidden` if `:id` does not match the authenticated user.

### `GET / POST /api/messages` and `PUT / PATCH / DELETE /api/messages/:id`
Header: `Authorization: Bearer <jwt>`.
Lists profile messages with an `isOwner` flag, creates new messages (`1–500` chars), and enforces strict ownership on edits and deletes (`403 Forbidden` if another user attempts to edit or delete someone else's message).

### `GET /api/dashboard` and `GET /api/jobs` / `GET /api/jobs/:id`
Header: `Authorization: Bearer <jwt>`.
- `GET /api/dashboard?category=...&location=...&q=...`: returns summary counts (`totalJobs`, `recentJobsCount`, `categoriesCount`, `locationsCount`, `matchingJobsCount`), category counts, location counts, 4 most recent jobs, and filtered available jobs.
- `GET /api/jobs?category=...&location=...&q=...`: lists available jobs filtered safely via parameterized search, category, and location filters, along with `categories` and `locations` counts.
- `GET /api/jobs/:id`: returns full job details including `poster`, `contactEmail`, `contactPhone`, `applicationsCount`, `hasApplied`, and `isOwner` (`400` on invalid ID, `404` if not found).
- `POST /api/jobs`: creates a validated job listing (`title`, `company`, `category`, `location`, `salary`, `description`, `contactEmail`, optional `contactPhone`, `workMode`, `employmentType`, `experienceLevel`, `skills`). Returns `409 Conflict` on duplicate `(title, company)`.
- `GET /api/my-jobs`: returns only jobs posted by the authenticated user (including closed/assigned/completed listings, `applicationsCount`, and `statusCounts`).
- `PUT / PATCH /api/jobs/:id`: edits a job post or updates `status`/`isActive`. Strictly owner-only (`403` for non-owners or seeded jobs; `409` on duplicate `(title, company)`).
- `PATCH / PUT /api/jobs/:id/status`: validates and updates job status (`Open`, `Assigned`, `Completed`). `Assigned` and `Completed` remove the job from public listings and block new applications; `Completed` is terminal (cannot transition back to `Open` or `Assigned`).
- `DELETE /api/jobs/:id`: strictly enforced ownership — returns `403 Forbidden` unless the authenticated user posted the job.
- `POST /api/jobs/:id/apply`: submits a job application with optional `coverNote` (<= 1000 chars). Prevents applying to own job (`400`) and duplicate applications (`409`).
- `GET /api/jobs/:id/applications`: lists applicants for a job (poster only, `403` for non-owners).
- `GET /api/poster/applications?status=...&jobId=...`: lists all incoming applications across the authenticated poster's jobs with status breakdown counts.
- `GET /api/applications`: lists the authenticated user's submitted applications, statuses, and employer `reviewNote`.
- `PATCH / PUT /api/applications/:id/status`: updates application status and optional `reviewNote` (<= 500 chars), recording `statusUpdatedAt`. Only the job poster can set employer statuses (locked once `Withdrawn`); only the applicant can set `Withdrawn` (blocked if `Accepted`, `Rejected`, or already `Withdrawn`).

- `GET /api/notifications?unreadOnly=true|false`: returns the authenticated user's notifications (`NEW_JOB`, `NEW_APPLICATION`, `APPLICATION_STATUS`) and `unreadCount`.
- `PATCH / POST /api/notifications/:id/read`: marks a notification read (strictly owner-only, `403` otherwise).
- `POST /api/notifications/read-all`: marks all of the authenticated user's notifications as read.
- `DELETE /api/notifications/:id`: deletes a notification (strictly owner-only, `403` otherwise).

- `POST /api/applications/:id/conversation`: opens or retrieves the private conversation between the job poster and applicant (`403` for unrelated users).
- `GET /api/conversations`: lists only conversations the authenticated user participates in (no `email`/`phone` exposed).
- `GET / POST /api/conversations/:id/messages`: reads messages (marking incoming as read) or sends a validated private message (`1–1000` chars). Strictly participant-only (`403` otherwise); sends a privacy-safe `DIRECT_MESSAGE` notification without leaking message text.
- `DELETE /api/direct-messages/:id`: sender-only delete (`403` otherwise).

- `GET /api/auth/permissions`: returns the caller's server-computed `role` and effective `permissions`.
- `GET /api/admin/rbac`: admin-only (`admin:rbac:read`) returning the live RBAC role-permission matrix (`user`, `poster`, `admin`) and recent `security_audit_logs` (recording denied `403` access attempts and privileged admin actions).
- `POST /api/reports`: authenticated users report a `job` or `user` (`reason`: 10–500 chars) for admin review.
- `GET /api/admin/overview`, `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `GET /api/admin/jobs`, `PATCH / DELETE /api/admin/jobs/:id`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`: strictly **admin-only** (`admin:*` permissions re-verified from SQLite on every request; `403` for non-admins). Supports optional `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars to provision an initial admin account.
- **Role separation**: `user` (job seeker + contextual poster on own jobs), `poster` (can post/manage own jobs & applicants; blocked from submitting job applications with `403 PERMISSION_DENIED` and blocked from `/api/admin/*`), and `admin` (full platform moderation + RBAC audit access).

## Security Controls

- **Password Security (Argon2id)**: Native `node:crypto` `argon2id` (`m=19456 KiB, t=2, p=1`, random 16-byte nonce) with backward-compatible verification and transparent auto-upgrade of legacy `scrypt$` hashes on login.
- **Password Reset & Account Recovery**: `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` use single-use SHA-256-hashed 32-byte random tokens (15-min TTL), prevent email enumeration, and revoke all existing JWT sessions on reset.
- **Account Security**: Secure server-side logout (`POST /api/auth/logout` via `revoked_tokens`), logout-all (`POST /api/auth/logout-all` via `token_version`), failed-login lockout (`423 Locked` after 5 attempts), and password-confirmed account deletion (`DELETE /api/auth/account`).
- **Privacy Protection**: Configurable `profileVisibility` (`public` / `employers` / `private`) and `shareContactOnApply` toggle that masks applicant email/phone (`pr***@domain`, `+••••••••1234`) when disabled.
- **API & CORS Security**: Strict `ALLOWED_ORIGINS` CORS allowlist, per-IP global and auth rate limiters, `X-Request-Id`, `COOP`, `CORP`, CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and 16 KB body limit.
- **Database Security**: Rejects `DB_PATH` inside `public/`, sets `PRAGMA secure_delete = ON`, `PRAGMA trusted_schema = OFF`, `PRAGMA foreign_keys = ON`, blocks dotfiles/`.sqlite`/`.db`/`.env`/`.log` in static serving, and uses parameterized queries exclusively.
- **Activity Logs**: `GET /api/admin/activity-logs` (admin-only) with `outcome` / `action` filters and automatic secret/password/token redaction.
- **Configuration**: Copy `.env.example` to `.env` — never commit secrets.
