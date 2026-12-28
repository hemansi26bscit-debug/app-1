# Changelog

All notable commit-by-commit progressions for this project are documented in this file (most recent first).

---

## [9f86475] - 2026-12-28 21:10:10 IST

- **Progression**: `9a1a78e` --> `3d1a7eb` --> `9f86475`
- **Old Commit Hash**: `9a1a78e` (changelog commit: `3d1a7eb`)
- **New Commit Hash**: `9f86475`
- **Timestamp (IST)**: `2026-12-28 21:10:10 IST`
- **Commit Message**: `docs(readme): add complete Jobora README documentation`

### Progression Summary
Replaced the placeholder root `README.md` (`# app-1`) with complete documentation for **Jobora** (`v1.0.0`).
Added the five required sections: Application Name, Application ID (`com.jobora.app` / `jobora-app`), Application Features, End Users (`user`, `poster`, `admin`), and Technical Flow with a Mermaid architecture diagram.
Also documented the REST API surface, project folder layout, local setup/testing commands, key environment variables, and Android APK build instructions referencing `Source-Code/android/INSTALL.md`.

### Keylogger Report
Latest local log file on disk is `setup/keylogger/Windows/logs/2026-12-26__15-00-28.log` (838 bytes, last modified `2026-12-26 15:33:32 IST`).
Earlier logs from `2026-12-26` remain on disk (`2026-12-26__14-28-51.log`, 917 bytes; `2026-12-26__12-09-17.log`, 1016 bytes).
No new `.log` file was created on `2026-12-28`, so this README update is not covered by a matching session keylog; raw keylog contents were not parsed.

---

## [9a1a78e] - 2026-12-26 09:52:00 IST

- **Progression**: `e1acf45` --> `86b1acb` --> `9a1a78e`
- **Old Commit Hash**: `e1acf45` (changelog commit: `86b1acb`)
- **New Commit Hash**: `9a1a78e`
- **Timestamp (IST)**: `2026-12-26 09:52:00 IST`
- **Commit Message**: `feat(android): prepare production config and build verified Jobora APK`

### Progression Summary
Prepared Jobora `v1.0.0` for production (`validateProductionConfig` in `src/config.js`, `NODE_ENV=production` startup fail-fast guard, `/api/health` version, `manifest.webmanifest`, `theme-color`).
Added the hardened native Android WebView app in `Source-Code/android/` (`com.jobora.app`, `minSdkVersion=24`, `targetSdkVersion=36`, HTTPS-only `network_security_config.xml` with emulator/loopback dev exception, `allowBackup=false`, locked WebView settings, server setup/offline fallback screen, and `INSTALL.md`).
Built and signature-verified `apk/jobora-1.0.0.apk` (53.2 KB, 54475 bytes, v2/v3 signatures verified via `apksigner`, SHA-256 `3190207E07432D835FFB5121C1578E8A3C9FE59B5E8D09E5F06C2BA921BF4EB1`, gitignored) using SDK build-tools `36.0.0` and Android Studio JBR; verified all **138/138** `node:test` cases pass.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-26__09-43-28.log` (68 bytes, last modified `2026-12-26 09:43:28 IST`).
Earlier session logs on disk include `2026-12-25__18-14-46.log` (2077 bytes) and `2026-12-26__06-14-54.log` (315 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [e1acf45] - 2026-12-24 15:46:00 IST

- **Progression**: `dac9ffb` --> `3567f9f` --> `e1acf45`
- **Old Commit Hash**: `dac9ffb` (changelog commit: `3567f9f`)
- **New Commit Hash**: `e1acf45`
- **Timestamp (IST)**: `2026-12-24 15:46:00 IST`
- **Commit Message**: `feat(security): complete prompts 17-24 hardening, privacy, lifecycle, logs, and tests`

### Progression Summary
Upgraded password hashing to native `node:crypto` **Argon2id** (`m=19456, t=2, p=1`) with legacy `scrypt$` auto-upgrade on login, and added SHA-256-hashed single-use password reset (`POST /api/auth/forgot-password`, `/reset-password`).
Added CORS allowlist, global + auth rate limiters, `X-Request-Id`, `COOP`/`CORP` headers, DB webroot guard, `PRAGMA secure_delete=ON`/`trusted_schema=OFF`, dotfile/`.sqlite`/`.env` static blocking, and `.env.example` (with `.env` ignored).
Added `src/privacy.js` (`profileVisibility`, `shareContactOnApply` masking), secure logout (`revoked_tokens`), logout-all (`token_version`), failed-login lockout (`423 Locked`), password-verified account deletion, secret-redacted activity logs (`GET /api/admin/activity-logs`), global loading/retry error handling, and verified all **133/133** `node:test` cases pass in 3.45 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__15-02-35.log` (275 bytes, last modified `2026-12-24 15:43:42 IST`).
It grew by 238 bytes since the previous commit checkpoint (`dac9ffb`, 37 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [dac9ffb] - 2026-12-24 15:23:00 IST

- **Progression**: `19c37f2` --> `28ba23d` --> `dac9ffb`
- **Old Commit Hash**: `19c37f2` (changelog commit: `28ba23d`)
- **New Commit Hash**: `dac9ffb`
- **Timestamp (IST)**: `2026-12-24 15:23:00 IST`
- **Commit Message**: `feat(security): enforce centralized RBAC for users, posters, jobs, and admins`

### Progression Summary
Added centralized RBAC module `Source-Code/src/rbac.js` defining explicit permissions for `user`, `poster`, and `admin` roles plus `security_audit_logs` in `src/db.js`.
Replaced scattered checks with backend `requirePermission(...)` guards across jobs, applications, poster views, reports, and `/api/admin/*`, logging denied `403` events and privileged admin mutations.
Added `GET /api/auth/permissions`, `GET /api/admin/rbac`, `poster` role option & RBAC audit UI in the Admin Dashboard, and `tests/rbac.test.js`; all 117 `node:test` cases pass in 2.69 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__15-02-35.log` (37 bytes, last modified `2026-12-24 15:14:42 IST`).
It grew by 36 bytes since the previous commit checkpoint (`19c37f2`, 1 byte).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [19c37f2] - 2026-12-24 15:07:00 IST

- **Progression**: `359309a` --> `a67632c` --> `19c37f2`
- **Old Commit Hash**: `359309a` (changelog commit: `a67632c`)
- **New Commit Hash**: `19c37f2`
- **Timestamp (IST)**: `2026-12-24 15:07:00 IST`
- **Commit Message**: `feat(admin): add RBAC admin dashboard for users, jobs, and reports`

### Progression Summary
Added `role` (`user`/`admin`) and `is_suspended` to `users` (safe `ALTER TABLE` migration), the `reports` table, and `Source-Code/src/adminService.js` with env/config admin seeding and self-lockout guards.
Added live DB-backed `requireAdmin` RBAC enforcement on `/api/admin/*` (overview, user role/suspension management, job moderation/deletion, report review/resolution) plus `POST /api/reports` for regular users.
Built the **Admin Dashboard** UI (shown only to admins) and **Report job** button on **Job Details**, added `admin.test.js`, and verified all 111 `node:test` cases pass in 2.71 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__15-02-35.log` (1 byte, created `2026-12-24 15:02:35 IST`).
Previous session log `2026-12-24__14-13-27.log` ended at 3729 bytes (`2026-12-24 14:54:26 IST`).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [359309a] - 2026-12-24 14:54:00 IST

- **Progression**: `bca249d` --> `2a220ad` --> `359309a`
- **Old Commit Hash**: `bca249d` (changelog commit: `2a220ad`)
- **New Commit Hash**: `359309a`
- **Timestamp (IST)**: `2026-12-24 14:54:00 IST`
- **Commit Message**: `feat(messaging): add private poster-applicant conversations with privacy controls`

### Progression Summary
Added `conversations` and `direct_messages` SQLite tables and `Source-Code/src/messagingService.js` restricting private communication strictly to the job poster and applicant of an application (`403` for unrelated third parties).
Enforced privacy controls (no `email`/`phone`/`password_hash` leaked in conversation responses; `DIRECT_MESSAGE` alerts omit raw message text) and sender-only deletion (`DELETE /api/direct-messages/:id`).
Added the **Private job conversations** UI inside **Messages**, one-click **Message poster** / **Message applicant** buttons, `messaging.test.js`, and verified all 103 `node:test` cases pass in 2.67 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (3592 bytes, last modified `2026-12-24 14:53:17 IST`).
It grew by 1437 bytes since the previous commit checkpoint (`bca249d`, 2155 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [bca249d] - 2026-12-24 14:41:00 IST

- **Progression**: `9593fe6` --> `ece3fa0` --> `bca249d`
- **Old Commit Hash**: `9593fe6` (changelog commit: `ece3fa0`)
- **New Commit Hash**: `bca249d`
- **Timestamp (IST)**: `2026-12-24 14:41:00 IST`
- **Commit Message**: `feat(notifications): add alerts for new jobs, applications, and status updates`

### Progression Summary
Added the `notifications` SQLite table and `Source-Code/src/notificationService.js`, hooking automatic creation for `NEW_JOB` (to other users), `NEW_APPLICATION` (to job poster), and `APPLICATION_STATUS` (status updates to applicant, withdrawals to poster).
Wired ownership-enforced endpoints `GET /api/notifications`, `PATCH / POST /api/notifications/:id/read`, `POST /api/notifications/read-all`, and `DELETE /api/notifications/:id` in `server.js`.
Added the header **Alerts** button with live unread badge and **Notifications** panel (`Unread only`, **Mark all read**, **View job**, **Mark read**, **Delete**) and verified all 95 `node:test` cases pass in 2.60 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (2155 bytes, last modified `2026-12-24 14:40:02 IST`).
It grew by 818 bytes since the previous commit checkpoint (`9593fe6`, 1337 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [9593fe6] - 2026-12-24 14:34:00 IST

- **Progression**: `7831998` --> `bf76044` --> `9593fe6`
- **Old Commit Hash**: `7831998` (changelog commit: `bf76044`)
- **New Commit Hash**: `9593fe6`
- **Timestamp (IST)**: `2026-12-24 14:34:00 IST`
- **Commit Message**: `feat(jobs): implement Open, Assigned, and Completed job statuses`

### Progression Summary
Added `status` (`Open`, `Assigned`, `Completed`) to `jobs` with safe `ALTER TABLE` migration, `validateJobStatusInput`, and strict `JOB_STATUS_TRANSITIONS` (`Completed` is terminal).
Implemented owner-only `PATCH / PUT /api/jobs/:id/status`, `statusCounts` in `GET /api/my-jobs`, automatic `is_active` synchronization, and application blocking on `Assigned`/`Completed` jobs.
Updated **My Jobs** (status summary chips, status dropdown + update button, locked badge on `Completed`) and **Job Details** with status badges, added `jobStatus.test.js`, and verified all 88 `node:test` cases pass in 2.48 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (1337 bytes, last modified `2026-12-24 14:33:18 IST`).
It grew by 356 bytes since the previous commit checkpoint (`7831998`, 981 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [7831998] - 2026-12-24 14:29:00 IST

- **Progression**: `ad6474e` --> `3799142` --> `7831998`
- **Old Commit Hash**: `ad6474e` (changelog commit: `3799142`)
- **New Commit Hash**: `7831998`
- **Timestamp (IST)**: `2026-12-24 14:29:00 IST`
- **Commit Message**: `feat(applications): add poster application management and review notes`

### Progression Summary
Added `review_note` and `status_updated_at` columns to `job_applications` (with safe `ALTER TABLE` migration) and `GET /api/poster/applications?status=...&jobId=...` with per-status breakdown counts.
Added status transition guards preventing posters from modifying `Withdrawn` applications and preventing applicants from withdrawing `Accepted`, `Rejected`, or already `Withdrawn` applications.
Built the **Manage Applicants** panel inside **My Jobs** (status/job filters, counts, review note input, update button), displayed employer notes in **Applications**, and verified all 83 `node:test` cases pass in 2.37 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (981 bytes, last modified `2026-12-24 14:28:30 IST`).
It grew by 371 bytes since the previous commit checkpoint (`ad6474e`, 610 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [ad6474e] - 2026-12-24 14:26:00 IST

- **Progression**: `90f651a` --> `b842256` --> `ad6474e`
- **Old Commit Hash**: `90f651a` (changelog commit: `b842256`)
- **New Commit Hash**: `ad6474e`
- **Timestamp (IST)**: `2026-12-24 14:26:00 IST`
- **Commit Message**: `feat(jobs): add My Jobs view, editing, and close/reopen management`

### Progression Summary
Added `GET /api/my-jobs` and ownership-enforced `PUT / PATCH /api/jobs/:id` in `Source-Code/src/jobService.js` and `server.js` so posters can edit details and close/reopen listings (`isActive`).
Closed listings are hidden from public feeds and reject new applications (`400`) while staying visible to the poster for applicant review, reopening, or deletion.
Built the **My Jobs** tab and edit form in `public/`, updated `dashboard.test.js`, added `myJobs.test.js`, and verified all 77 `node:test` cases pass in 2.59 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (610 bytes, last modified `2026-12-24 14:25:16 IST`).
It grew by 500 bytes since the previous commit checkpoint (`90f651a`, 110 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [90f651a] - 2026-12-24 14:21:00 IST

- **Progression**: `2a65b3c` --> `a584b21` --> `90f651a`
- **Old Commit Hash**: `2a65b3c` (changelog commit: `a584b21`)
- **New Commit Hash**: `90f651a`
- **Timestamp (IST)**: `2026-12-24 14:21:00 IST`
- **Commit Message**: `feat(applications): add detailed job page, apply flow, and status tracking`

### Progression Summary
Added the `job_applications` SQLite table (`UNIQUE(job_id, user_id)` duplicate prevention) and enriched `GET /api/jobs/:id` with poster info, `applicationsCount`, and `hasApplied`.
Implemented `POST /api/jobs/:id/apply` (blocks self-apply and duplicates), `GET /api/jobs/:id/applications` (poster-only), `GET /api/applications`, and `PATCH /api/applications/:id/status` with strict applicant/poster role checks, plus canonical Base64URL signature validation in `src/jwt.js`.
Built the dedicated **Job Details** page and **Applications** tracking tab (with status pills, withdraw option, and poster applicant status dropdown) and verified all 69 `node:test` cases pass in 2.24 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__14-13-27.log` (110 bytes, last modified `2026-12-24 14:20:48 IST`).
Previous session log `2026-12-24__13-00-54.log` reached 1279 bytes (`2026-12-24 13:32:49 IST`).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [2a65b3c] - 2026-12-24 13:16:00 IST

- **Progression**: `81eba93` --> `0d7962f` --> `2a65b3c`
- **Old Commit Hash**: `81eba93` (changelog commit: `0d7962f`)
- **New Commit Hash**: `2a65b3c`
- **Timestamp (IST)**: `2026-12-24 13:16:00 IST`
- **Commit Message**: `feat(jobs): add Find Jobs view with search, category, and location filters`

### Progression Summary
Added `listLocations()` and safe case-insensitive parameterized location filtering (`?location=...`) alongside search and category filters in `Source-Code/src/jobService.js` and `Source-Code/src/server.js`.
Updated the Jobora navigation to 5 tabs (**Home**, **Find Jobs**, **Post a Job**, **My Profile**, **Messages**) and added dynamic category and location filter dropdowns synced with the category chips and search bar.
Added `Source-Code/tests/findJobs.test.js` covering location counts, combined filters, SQL injection safety, and dynamic location discovery; verified all 59 `node:test` cases pass in 3.03 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__13-00-54.log` (1209 bytes, last modified `2026-12-24 13:12:29 IST`).
It grew by 107 bytes since the previous commit checkpoint (`81eba93`, 1102 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [81eba93] - 2026-12-24 13:12:00 IST

- **Progression**: `a245235` --> `bc69295` --> `81eba93`
- **Old Commit Hash**: `a245235` (changelog commit: `bc69295`)
- **New Commit Hash**: `81eba93`
- **Timestamp (IST)**: `2026-12-24 13:12:00 IST`
- **Commit Message**: `feat(jobs): implement validated job posting with contact details`

### Progression Summary
Extended the `jobs` SQLite table with `contact_email`, `contact_phone`, and `posted_by_user_id` (with safe `ALTER TABLE` migration) and added `validateJobPostInput` in `Source-Code/src/validation.js`.
Implemented authenticated `POST /api/jobs` (with duplicate `(title, company)` `409` prevention) and ownership-checked `DELETE /api/jobs/:id` (`403` for non-owners or seeded jobs) in `jobService.js` and `server.js`.
Added the **Post a Job** navigation tab, form, and job-detail contact/delete controls in `public/`, updated `dashboard.test.js`, added `postJob.test.js`, and verified all 52 `node:test` cases pass in 2.10 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__13-00-54.log` (1102 bytes, last modified `2026-12-24 13:11:00 IST`).
It grew by 873 bytes since the previous commit checkpoint (`a245235`, 229 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [a245235] - 2026-12-24 13:06:00 IST

- **Progression**: `9067b0b` --> `ea1c723` --> `a245235`
- **Old Commit Hash**: `9067b0b` (changelog commit: `ea1c723`)
- **New Commit Hash**: `a245235`
- **Timestamp (IST)**: `2026-12-24 13:06:00 IST`
- **Commit Message**: `feat(dashboard): add home dashboard with jobs, categories, and navigation`

### Progression Summary
Added the `jobs` SQLite table with idempotent seed data (10 Jobora listings across 7 categories) and `Source-Code/src/jobService.js` supporting parameterized category filtering, safe escaped `LIKE` search, recent listings, and job details.
Implemented authenticated endpoints `GET /api/dashboard`, `GET /api/jobs`, and `GET /api/jobs/:id` inside `Source-Code/src/server.js`.
Built the Home Dashboard UI with Home / My Profile / Messages navigation, summary cards, interactive category filters, recent jobs grid, searchable available jobs, and job details panel, with all 45 `node:test` cases passing in 2.02 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__13-00-54.log` (229 bytes, last modified `2026-12-24 13:02:42 IST`).
Previous session log `2026-12-24__12-30-01.log` ended at 2698 bytes (`2026-12-24 12:59:42 IST`).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [9067b0b] - 2026-12-24 13:01:00 IST

- **Progression**: `f2e13e9` --> `a032870` --> `9067b0b`
- **Old Commit Hash**: `f2e13e9` (changelog commit: `a032870`)
- **New Commit Hash**: `9067b0b`
- **Timestamp (IST)**: `2026-12-24 13:01:00 IST`
- **Commit Message**: `feat(profile): add user profile and owner-only message editing`

### Progression Summary
Added profile fields (`headline`, `bio`, `location`, `skills`) with safe `ALTER TABLE` migration plus a `profile_messages` table with foreign-key cascade in `Source-Code/src/db.js`.
Implemented `profileService.js` and authenticated REST endpoints (`/api/profile`, `/api/users/:id/profile`, `/api/messages`, `/api/messages/:id`) enforcing strict ownership (`403 Forbidden` on cross-user edits/deletes) and duplicate-phone checks (`409`).
Built the authenticated My Profile and Messages UI using XSS-safe DOM rendering (`textContent`), and verified all 36 `node:test` cases pass in 1.94 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__12-30-01.log` (2640 bytes, last modified `2026-12-24 12:59:15 IST`).
It grew by 705 bytes since the previous commit checkpoint (`f2e13e9`, 1935 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [f2e13e9] - 2026-12-24 12:51:00 IST

- **Progression**: `1236ffa` --> `189d013` --> `f2e13e9`
- **Old Commit Hash**: `1236ffa` (changelog commit: `189d013`)
- **New Commit Hash**: `f2e13e9`
- **Timestamp (IST)**: `2026-12-24 12:51:00 IST`
- **Commit Message**: `feat(auth): implement secure JWT login and session verification`

### Progression Summary
Added HS256 JWT signing/verification (`Source-Code/src/jwt.js`) with constant-time signature checks, issuer/audience validation, strict `alg: "HS256"` enforcement, and expiration handling.
Implemented `POST /api/auth/login` (scrypt verification, timing-defense dummy hash for unknown emails, generic `401` errors, rate limiting) and protected `GET /api/auth/me` plus clean `closeAllConnections()` shutdown.
Updated the Jobora UI with Sign in / Create account tabs, session verification, and sign out, and verified all 25 `node:test` cases pass in 1.93 s.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__12-30-01.log` (1935 bytes, last modified `2026-12-24 12:49:50 IST`).
It grew by 530 bytes since the previous commit checkpoint (`1236ffa`, 1405 bytes).
Raw keylog contents were not parsed automatically because `python` is unavailable on this machine.

---

## [1236ffa] - 2026-12-24 12:48:00 IST

- **Progression**: `9246b80` --> `1236ffa`
- **Old Commit Hash**: `9246b80`
- **New Commit Hash**: `1236ffa`
- **Timestamp (IST)**: `2026-12-24 12:48:00 IST`
- **Commit Message**: `feat(auth): implement secure user registration with SQLite`

### Progression Summary
Added a zero-dependency Node.js + built-in SQLite (`node:sqlite`) backend and REST API (`POST /api/auth/register`, `GET /api/health`) inside `Source-Code/`.
Implemented strict validation/normalization (name, email, phone, password), `crypto.scrypt` password hashing, duplicate email/phone prevention, security headers, rate limiting, and path-traversal protection.
Built a responsive Jobora registration UI (`public/`) with live password rules and field-level error handling, updated `.gitignore`, and verified all 13 automated `node:test` cases pass.

### Keylogger Report
Latest local log file is `setup/keylogger/Windows/logs/2026-12-24__12-30-01.log` (1405 bytes, last modified `2026-12-24 12:43:35 IST`).
Note: the log file is gitignored and its raw contents were not parsed automatically because `python` is unavailable on this machine.
Binary note: the local executable is named `klog_main.exe`, while `setup/keylogger/Windows/*.ps1` expects `klog.exe`.

---

## [a2b4a70] - 2026-12-10 23:51:22 IST

- **Progression**: `a46535e` --> `57bde24` --> `a2b4a70`
- **Old Commit Hash**: `a46535e`
- **New Commit Hash**: `a2b4a70`
- **Timestamp (IST)**: `2026-12-10 23:51:22 IST`
- **Commit Message**: `chore(template): single-copy agent layout and 5-step build prompt`

### Progression Summary
Removed the duplicate root .agents/, keylogger/ and .opencode/commands copies so setup/ is the single home for the agent.
Added a root opencode.json that registers the nested skill, loads setup/AGENTS.md and defines /commit from setup/COMMIT_COMMAND.md.
Renamed the app folder SRC/ to Source-Code/ and rewrote PROMPT.md as a five-step build plan with commit checkpoints, screenshots, APK and AAB output.
Deleted the 53.63 MB apk/app-release.apk artifact and repointed setup docs, SKILL.md and update_changelog.py to setup/ paths.

### Keylogger Report
setup/keylogger/Windows/logs/2026-12-10__22-20-26.log (6.8 KB) covers this session in VS Code on application-02.
It records the OpenCode chat asking which files matter, the request to stop duplicating the agent, and the SRC to Source-Code rename.
It also shows edits to PROMPT.md, README.md and COMMIT_COMMAND.md, plus typing /commit.
A newer log, 2026-12-10__23-00-00.log, is empty, and no root keylogger/ logs exist because that folder was removed.

---

## [a46535e] - 2026-12-10 22:34:40 IST

- **Progression**: `None (Initial Commit)` --> `a46535e`
- **Old Commit Hash**: `None (Initial Commit)`
- **New Commit Hash**: `a46535e`
- **Timestamp (IST)**: `2026-12-10 22:34:40 IST`
- **Commit Message**: `first commit on the opencode`

### Progression Summary
Added the commit-progression-changelog-builder skill and the /commit slash command.
Documented the mandatory two-commit changelog workflow in AGENTS.md and PROMPT.md.
Promoted the keylogger to keylogger/ with logs/.gitkeep tracked and binaries/logs ignored.
Captured the initial project template (docs, assets, APK) in the repository's first commit.

### Keylogger Report
keylogger/Windows/logs/ contains only .gitkeep; no promoted-keylogger .log exists for this session.
The active keylogger is klog_main.exe (pid 11636) running from setup/keylogger/Windows/, writing to setup logs.
Its newest log, 2026-12-10__22-20-26.log, records the VS Code edits and git add/commit typing behind this commit.
No root-path keylog matched this commit; start the promoted keylogger/Windows copy to populate that folder.

---
