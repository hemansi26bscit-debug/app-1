# Jobora

**Jobora** is a full-stack, security-hardened web and Android career portal built with a zero-dependency **Node.js + built-in SQLite (`node:sqlite`)** backend, a responsive HTML/CSS/JavaScript frontend, and a hardened native **Android WebView** client.

> Repository: [hemansi26bscit-debug/app-1](https://github.com/hemansi26bscit-debug/app-1.git)

---

## 1. Application Name

**Jobora** — Secure Career & Job Marketplace Portal (`v1.0.0`)

## 2. Application ID

| Identifier | Value |
| --- | --- |
| **Android Application ID (Package Name)** | `com.jobora.app` |
| **Web / Backend Package Name** | `jobora-app` |
| **Version** | `1.0.0` (`versionCode: 1`) |
| **Android SDK Targets** | `minSdkVersion: 24` (Android 7.0) · `targetSdkVersion: 36` (Android 16) |
| **JWT Issuer / Audience** | `jobora-api` / `jobora-client` |
| **APK Output** | `apk/jobora-1.0.0.apk` (gitignored; built via `Source-Code/android/build-apk.ps1`) |

---

## 3. Application Features

### Authentication & Account Security
- **User Registration & Login**: Validated name, email, phone, and password rules with duplicate email/phone prevention (`409 Conflict`) and generic `401` login responses to prevent user enumeration.
- **Argon2id Password Hashing**: Native `node:crypto` Argon2id (`m=19456 KiB, t=2, p=1`, random 16-byte nonce) with transparent auto-upgrade of legacy `scrypt$` hashes on login.
- **HS256 JWT Sessions**: Signed with constant-time HMAC-SHA256 verification, issuer/audience validation, strict algorithm checks, and `jti` tracking.
- **Session Revocation & Logout**: Server-side single-session logout (`revoked_tokens`) and global logout-all (`token_version`).
- **Brute-Force Protection**: Per-IP rate limiting plus account lockout (`423 Locked`) after configurable failed login attempts (default: `5` attempts for `15` minutes).
- **Password Recovery & Account Deletion**: Single-use, SHA-256-hashed reset tokens (`15`-minute TTL) that invalidate prior sessions on reset, and password-confirmed account deletion.

### User Profile & Privacy Controls
- **Profile Management**: Editable `name`, `phone`, `headline`, `location`, `skills`, and `bio` (`email` is read-only).
- **Visibility & Contact Masking**: Configurable `profileVisibility` (`public`, `employers`, `private`) and `shareContactOnApply` toggle that masks email (`ab***@domain`) and phone (`+••••••••1234`) when disabled.
- **Profile Messages**: Create, edit, and delete personal profile messages with strict owner-only enforcement (`403 Forbidden` for cross-user changes).

### Job Discovery & Home Dashboard
- **Dashboard Overview**: Live counters for available jobs, recent jobs, and active categories.
- **Seeded Marketplace Data**: Idempotent seeding of 10 realistic job listings across 7 categories (*Engineering*, *Design*, *Data & Analytics*, *Marketing*, *Operations*, *Human Resources*, *Finance*).
- **Find Jobs Filters**: Combined keyword search (`title`, `company`, `skills`), category chips/dropdown, and dynamic location filter using safe parameterized queries.
- **Dedicated Job Details Page**: Displays full description, salary, work mode, employment type, experience level, skills, poster info, application count, job status badge, contact details, apply form, and report/delete actions.

### Job Posting & Lifecycle Management
- **Post a Job**: Validated listing creation (`title`, `company`, `category`, `location`, `salary`, `description`, `contactEmail`, optional `contactPhone`, `workMode`, `employmentType`, `experienceLevel`, `skills`) with duplicate `(title, company)` prevention (`409 Conflict`).
- **My Jobs Workspace**: Owner-only view of posted jobs (including closed/assigned/completed listings), editing, close/reopen toggle (`isActive`), and deletion.
- **Enforced Job Status Workflow**: Jobs transition across `Open`, `Assigned`, and `Completed` (terminal state). `Assigned` and `Completed` jobs are removed from public listings and block new applications.

### Applications & Applicant Review
- **Apply Flow**: One-click application with optional cover note (`≤ 1000` chars); blocks self-applications and duplicate applications (`UNIQUE(job_id, user_id)`).
- **Status Tracking**: Track applications through `Submitted`, `Under Review`, `Shortlisted`, `Interview`, `Accepted`, `Rejected`, and `Withdrawn`.
- **Manage Applicants Panel**: Posters filter incoming applications by job and status, view status counts, attach employer `reviewNote` feedback (`≤ 500` chars), and update statuses with guardrails (`Withdrawn` applications are locked; applicants cannot withdraw `Accepted`/`Rejected` ones).

### Private Messaging & Notifications
- **Private Job Conversations**: Strictly scoped 1-to-1 messaging between the job poster and applicant tied to an application (`403 Forbidden` for third parties), with read tracking, sender-only message deletion, and zero contact-field leakage.
- **In-App Notifications**: Automated alerts for `NEW_JOB`, `NEW_APPLICATION`, `APPLICATION_STATUS`, and `DIRECT_MESSAGE` (omits raw message text for privacy), with unread counter, unread filter, mark read/all read, and delete controls.

### RBAC & Admin Moderation Dashboard
- **Centralized Role-Based Access Control (`src/rbac.js`)**: Explicit permission matrix for `user`, `poster`, and `admin` roles, re-verified against SQLite on every protected request.
- **Moderation Reports**: Users can report suspicious jobs or users (`Open`, `Reviewed`, `Resolved`, `Dismissed`).
- **Admin Dashboard**: Overview metrics, user role/suspension management (with self-lockout protection), job moderation/deletion, report resolution, live RBAC matrix viewer, and secret-redacted `security_audit_logs` / activity logs.

### Security & Platform Hardening
- **HTTP & API Protections**: Strict `ALLOWED_ORIGINS` CORS allowlist, CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `COOP`, `CORP`, `Permissions-Policy`, `X-Request-Id`, `16 KB` body size limit, and static blocking for dotfiles/`.sqlite`/`.db`/`.env`/`.log`.
- **SQLite Hardening**: WAL mode, `PRAGMA foreign_keys = ON`, `PRAGMA secure_delete = ON`, `PRAGMA trusted_schema = OFF`, parameterized queries everywhere, and startup refusal if `DB_PATH` is inside `public/`.
- **Production Config Guard**: `validateProductionConfig()` verifies strong `JWT_SECRET`, persistent `DB_PATH`, disabled `DEV_EXPOSE_RESET_TOKEN`, and no wildcard CORS before startup in production.
- **Hardened Android Client**: Native WebView wrapper (`MainActivity.java`) with `allowBackup=false`, global HTTPS enforcement via `network_security_config.xml` (loopback/emulator HTTP exception only for `10.0.2.2`, `127.0.0.1`, `localhost`), locked WebView settings (disabled file/content/geo access, no mixed content, debugging off), external link delegation, and a built-in server setup/offline fallback screen (`setup.html`).

---

## 4. End Users

| User Role | RBAC Role | Primary Goals & Capabilities |
| --- | --- | --- |
| **Job Seekers** | `user` | Register and manage their profile & privacy settings, browse/search/filter jobs, view job details, submit and withdraw applications, track employer review notes, receive alerts, message posters privately, report abusive listings, and optionally post/manage their own jobs. |
| **Job Posters / Employers** | `poster` *(or `user` on own jobs)* | Publish validated job listings, edit/close/reopen/delete their own postings, manage job lifecycle statuses (`Open` → `Assigned` → `Completed`), review incoming applicants with status filters and notes, and communicate privately with applicants. Dedicated `poster` accounts are blocked from submitting job applications and from `/api/admin/*`. |
| **Platform Administrators** | `admin` | Monitor platform overview stats, manage user roles and suspensions, moderate or remove job postings, review and resolve user reports, inspect the live RBAC role-permission matrix, and audit secret-redacted security/activity logs. |

---

## 5. Technical Flow

### High-Level Architecture

```mermaid
flowchart TD
    subgraph Clients["Clients"]
        Web["Responsive Web UI (public/index.html, app.js, styles.css)"]
        Android["Android App (com.jobora.app — MainActivity WebView)"]
    end

    subgraph Server["Node.js HTTP API Server (Source-Code/src/server.js)"]
        Headers["Security Headers + CORS + X-Request-Id + Rate Limiter"]
        Auth["Auth & JWT Middleware (jwt.js, authService.js, security.js)"]
        RBAC["Centralized RBAC & Audit Logger (rbac.js, privacy.js)"]
        Services["Domain Services: profile, job, notification, messaging, admin"]
    end

    subgraph Data["Persistence Layer"]
        DB["SQLite via node:sqlite (data/jobora.sqlite)"]
    end

    Web -->|"HTTPS / REST JSON + Bearer JWT"| Headers
    Android -->|"WebView + network_security_config.xml"| Headers
    Headers --> Auth
    Auth --> RBAC
    RBAC --> Services
    Services -->|"Parameterized SQL (WAL, FK, secure_delete)"| DB
```

### Core End-to-End Flows

1. **Startup & Configuration Flow**:
   - `src/config.js` loads environment variables (`HOST`, `PORT`, `DB_PATH`, `JWT_SECRET`, CORS, rate limits, lockout thresholds, optional `ADMIN_*` seed).
   - In `NODE_ENV=production`, `validateProductionConfig()` fails fast if secrets or security settings are unsafe.
   - `src/db.js` verifies `DB_PATH` is outside `public/`, opens SQLite with hardened PRAGMAs, creates tables/indexes, runs safe `ALTER TABLE` migrations, and idempotently seeds the initial 10 jobs.

2. **Authentication & Session Lifecycle**:
   - **Register** (`POST /api/auth/register`) → validates inputs (`src/validation.js`) → hashes password with Argon2id (`src/security.js`) → stores user in SQLite → returns sanitized public profile.
   - **Login** (`POST /api/auth/login`) → checks lockout (`423`) and verifies password (auto-upgrading legacy `scrypt$` hashes) → signs HS256 JWT with `jti` and `token_version` (`src/jwt.js`).
   - **Authenticated Requests** → `Authorization: Bearer <jwt>` is verified against signature, expiry, issuer, audience, `revoked_tokens`, `token_version`, and live DB `is_suspended` / `role` state.
   - **Logout / Reset** → revokes token `jti` (`POST /api/auth/logout`) or increments `token_version` (`POST /api/auth/logout-all`, `POST /api/auth/reset-password`).

3. **Job Discovery, Posting & Status Transition**:
   - Seekers query `GET /api/dashboard`, `GET /api/jobs?category=&location=&q=`, and `GET /api/jobs/:id` (active `Open` jobs only for public feed).
   - Posters submit `POST /api/jobs` → creates listing and emits `NEW_JOB` notifications to other users.
   - Posters manage listings via `GET /api/my-jobs`, `PUT/PATCH /api/jobs/:id`, and `PATCH/PUT /api/jobs/:id/status`. Moving a job to `Assigned` or `Completed` sets `is_active = 0` and blocks new applications; `Completed` is terminal.

4. **Application & Review Workflow**:
   - Applicant calls `POST /api/jobs/:id/apply` → checks permission (`application:create`), job active/`Open`, not self-apply, not duplicate → inserts into `job_applications` and creates a `NEW_APPLICATION` alert for the poster.
   - Poster filters applicants via `GET /api/poster/applications` or `GET /api/jobs/:id/applications`, honoring the applicant's `shareContactOnApply` privacy masking.
   - Status updates (`PATCH /api/applications/:id/status`) enforce role rules (poster vs. applicant withdrawal) and trigger `APPLICATION_STATUS` notifications.

5. **Private Messaging & Notifications**:
   - Either the poster or applicant of an application calls `POST /api/applications/:id/conversation` to open/retrieve the unique conversation.
   - Only the two participants can read/send messages (`GET/POST /api/conversations/:id/messages`); sending creates a privacy-safe `DIRECT_MESSAGE` notification without exposing message text, and deletion (`DELETE /api/direct-messages/:id`) is sender-only.

6. **RBAC Enforcement & Admin Moderation**:
   - Every protected route checks `requirePermission(...)` via `src/rbac.js`. Denied `403` attempts and privileged mutations are written to `security_audit_logs` with secret redaction (`src/privacy.js`).
   - Admins monitor and act via `/api/admin/overview`, `/api/admin/users`, `/api/admin/jobs`, `/api/admin/reports`, `/api/admin/rbac`, and `/api/admin/activity-logs`.

7. **Android WebView Connection Flow**:
   - `MainActivity.java` loads a saved allowed server URL from `SharedPreferences` (`jobora_prefs`). If unset or unreachable, it renders `assets/setup.html`.
   - HTTPS is enforced globally; cleartext HTTP is permitted only for `10.0.2.2`, `127.0.0.1`, and `localhost` for local testing. External links (`http/https/mailto/tel`) are handed off to Android intents instead of loading inside the WebView.

---

## REST API Overview

| Domain | Endpoints |
| --- | --- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `DELETE /api/auth/account`, `GET /api/auth/permissions` |
| **Profile & Notes** | `GET/PUT/PATCH /api/profile`, `GET/PUT/PATCH /api/users/:id/profile`, `GET/POST /api/messages`, `PUT/PATCH/DELETE /api/messages/:id` |
| **Jobs** | `GET /api/dashboard`, `GET/POST /api/jobs`, `GET /api/my-jobs`, `GET/PUT/PATCH/DELETE /api/jobs/:id`, `PATCH/PUT /api/jobs/:id/status` |
| **Applications** | `POST /api/jobs/:id/apply`, `GET /api/jobs/:id/applications`, `GET /api/poster/applications`, `GET /api/applications`, `PATCH/PUT /api/applications/:id/status` |
| **Notifications** | `GET /api/notifications`, `PATCH/POST /api/notifications/:id/read`, `POST /api/notifications/read-all`, `DELETE /api/notifications/:id` |
| **Conversations** | `POST /api/applications/:id/conversation`, `GET /api/conversations`, `GET/POST /api/conversations/:id/messages`, `DELETE /api/direct-messages/:id` |
| **Reports & Admin** | `POST /api/reports`, `GET /api/admin/overview`, `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `GET /api/admin/jobs`, `PATCH/DELETE /api/admin/jobs/:id`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`, `GET /api/admin/rbac`, `GET /api/admin/activity-logs` |

---

## Project Structure

```text
Common-Template/
├── README.md                        # Project overview & technical documentation
├── CHANGELOG.md                     # Commit-by-commit progression log
├── Source-Code/
│   ├── package.json                 # Scripts (start, test, build:apk, verify:prod)
│   ├── .env.example                 # Environment variable template (never commit .env)
│   ├── src/
│   │   ├── server.js                # HTTP server, router, CORS, static serving
│   │   ├── config.js                # Env config loader & production validator
│   │   ├── db.js                    # SQLite connection, schema, migrations, seed data
│   │   ├── security.js              # Argon2id/scrypt hashing, headers, CORS, rate limit
│   │   ├── jwt.js                   # HS256 JWT signing & verification
│   │   ├── rbac.js                  # Roles, permissions matrix, security audit logger
│   │   ├── privacy.js               # Contact masking & secret log redaction
│   │   ├── validation.js            # Request validators & status enums
│   │   ├── authService.js           # Registration, login, lockout, reset, deletion
│   │   ├── profileService.js        # User profile & profile messages
│   │   ├── jobService.js            # Jobs, dashboard, filters, applications, status
│   │   ├── notificationService.js   # In-app notification lifecycle
│   │   ├── messagingService.js      # Private poster–applicant conversations
│   │   └── adminService.js          # Moderation, user/job/report admin actions
│   ├── public/                      # Responsive web UI (index.html, app.js, styles.css, manifest.webmanifest)
│   ├── android/                     # Native Android wrapper (com.jobora.app), build-apk.ps1, INSTALL.md
│   └── tests/                       # 17 automated node:test suites (138 test cases)
├── apk/                             # Built APK output folder (binaries gitignored)
├── assets/                          # Project screenshots & media assets
└── setup/                           # Repository workflow & commit agent scaffolding
```

---

## Getting Started

### Prerequisites
- **Node.js `>= 22.5.0`** (uses built-in `node:sqlite` and `node:test`)
- *(Optional, for APK build)* Android Studio / SDK build-tools `36.0.0` + JDK

### Run Locally

```powershell
cd Source-Code
Copy-Item .env.example .env   # edit secrets before deploying
node src/server.js            # starts at http://127.0.0.1:3000
```

### Run Tests & Production Check

```powershell
cd Source-Code
npm test              # runs all 17 test suites (node --test tests/*.test.js)
npm run verify:prod   # validates production config requirements
```

### Build & Install the Android APK

```powershell
cd Source-Code
npm run build:apk     # outputs ../apk/jobora-1.0.0.apk
```

See [Source-Code/android/INSTALL.md](Source-Code/android/INSTALL.md) for release signing, ADB install, sideloading, and emulator/production connection steps.

### Key Environment Variables

See [Source-Code/.env.example](Source-Code/.env.example) for all options, including:
- `HOST` / `PORT` (defaults: `127.0.0.1:3000`)
- `DB_PATH` (default: `./data/jobora.sqlite`, must be outside `public/`)
- `JWT_SECRET` (32+ random characters, required in production)
- `ALLOWED_ORIGINS` (comma-separated CORS allowlist; no `*` in production)
- `RATE_LIMIT_MAX` / `API_RATE_LIMIT_MAX` / `MAX_FAILED_LOGINS` / `LOCKOUT_DURATION_MS`
- `DEV_EXPOSE_RESET_TOKEN` (must be `false` in production)
- `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PHONE` / `ADMIN_PASSWORD` (optional initial admin seed)
