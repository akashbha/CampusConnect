# Auth, Verified Student Onboarding & Admin Setup API Contract

This document defines the exact backend contract implemented on `feature/verified-onboarding` for Codex to wire up UI screens without guessing fields or error codes.

---

## 1. Student Signup (`POST /api/auth/register` or `/api/auth/student/register`)

- **Public.** Enforces `ALLOWED_EMAIL_DOMAIN` (default `rvce.edu.in`), `role === "STUDENT"`, unique email, unique VTU USN (`^1RV[0-9]{2}[A-Z]{2,4}[0-9]{2,3}$`), and password `>= 8` chars (rejects demo passwords).
- **Important change:** Signup **no longer returns JWT tokens or sets a refresh cookie**. The student must verify email ownership first.

### Request Body
```json
{
  "name": "Student Name",
  "email": "student@rvce.edu.in",
  "password": "UniqueStrongPassword!2026",
  "department": "Computer Science",
  "usn": "1RV26CS888",
  "degreeLevel": "UG",
  "year": 2,
  "semester": 3,
  "skills": ["TypeScript", "React"]
}
```

### Success Response (`201 Created`)
```json
{
  "success": true,
  "message": "Account created. Check your institutional email to verify ownership before signing in.",
  "data": {
    "user": {
      "id": "usr_...",
      "email": "student@rvce.edu.in",
      "role": "STUDENT",
      "status": "PENDING_VERIFICATION",
      "emailVerified": false,
      "verified": false,
      "verificationStatus": "PENDING"
    },
    "requiresEmailVerification": true,
    "verificationSent": true,
    "expiresAt": "2026-12-31T17:00:00.000Z"
  }
}
```
> **Note:** In production (`NODE_ENV=production`), if SMTP/`APP_URL` is not configured, signup fails closed with `503 EMAIL_NOT_CONFIGURED`. In dev/test without SMTP, `verificationSent` is `false` and the account still cannot log in until verified.

### Error Codes
| HTTP | `error.code` | Meaning |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Missing fields, weak/demo password, or missing USN |
| `400` | `INVALID_USN_FORMAT` | USN does not match RVCE pattern |
| `403` | `INVALID_DOMAIN` | Email does not end with `@ALLOWED_EMAIL_DOMAIN` |
| `403` | `ROLE_REQUIRES_APPROVAL` | Caller attempted `FACULTY`, `COLLEGE_ADMIN`, or `ADMIN` |
| `409` | `EMAIL_ALREADY_EXISTS` | Account already exists with this email |
| `409` | `USN_ALREADY_EXISTS` | Account already exists with this USN |
| `503` | `EMAIL_NOT_CONFIGURED` | SMTP or HTTPS `APP_URL` missing in production |
| `503` | `EMAIL_DELIVERY_FAILED` | SMTP delivery failed (new unverified user rolled back) |

---

## 2. Confirm Student Email Verification (`POST /api/auth/verify-student-email`)

Email link format: `<APP_URL>/verify-email#<64-char-hex-token>` (token stays in URL fragment `#token`, never in query string).

- Tokens are stored **only as SHA-256 hashes** in SQLite `account_links`, expire after **24 hours**, and are **single-use**.
- Rate limited: `15` attempts per `15 min` per IP.

### Request Body
```json
{ "token": "<64-char-lowercase-hex-token>" }
```

### Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Email verified successfully. You can now sign in.",
  "data": {
    "user": { "...": "sanitized User with emailVerified: true, status: 'ACTIVE'" },
    "verifiedAt": "2026-12-30T17:05:00.000Z"
  }
}
```

### Error Codes
| HTTP | `error.code` | UI Guidance |
| :--- | :--- | :--- |
| `400` | `TOKEN_INVALID_FORMAT` | Malformed link — prompt to copy full link or resend |
| `400` | `TOKEN_INVALID` | Unknown token — prompt to resend |
| `400` | `TOKEN_ALREADY_USED` | Already verified or superseded by a newer link — prompt to sign in or check latest email |
| `400` | `TOKEN_EXPIRED` | Link expired (>24h) — show **Resend verification email** form |
| `400` | `ACCOUNT_UNAVAILABLE` | Account no longer eligible |
| `403` | `ACCOUNT_SUSPENDED` | Direct user to administration |
| `429` | `RATE_LIMITED` | Wait 15 minutes before retrying |

---

## 3. Resend Verification Email (`POST /api/auth/email-verification/resend`)

- Anti-enumeration: unknown, already-verified, or suspended emails return generic `200`.
- Invalidates all previous unused verification links for that email.
- Enforces **60-second per-email cooldown** and **`5` requests / 15 min per IP**.

### Request Body
```json
{ "email": "student@rvce.edu.in" }
```

### Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "If an unverified student account exists for this email, a verification link has been sent.",
  "data": {
    "expiresAt": "2026-12-31T17:00:00.000Z",
    "retryAfterSeconds": 60
  }
}
```
> `data` is omitted for anti-enumeration generic responses (unknown/already-verified accounts).

### Error Codes
| HTTP | `error.code` | Meaning |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Missing or malformed email |
| `429` | `RESEND_COOLDOWN` | Wait `error.retryAfterSeconds` seconds before retrying |
| `429` | `RATE_LIMITED` | IP limit exceeded (`5` / 15 min) |
| `503` | `EMAIL_NOT_CONFIGURED` | SMTP / `APP_URL` not configured |
| `503` | `EMAIL_DELIVERY_FAILED` | SMTP send failed (unused token deleted) |

---

## 4. Login & Protected Routes Behavior

- `POST /api/auth/login` (and `/auth/student/login`) returns **`403 EMAIL_NOT_VERIFIED`** with `error.email` if a student has not verified email ownership yet (no tokens, no cookie).
- `POST /api/auth/refresh` and `authenticate` middleware also reject `PENDING_VERIFICATION` / unverified students (`403 EMAIL_NOT_VERIFIED`) and `SUSPENDED` accounts (`403 ACCOUNT_SUSPENDED`).
- `POST /api/auth/verify-email` remains **admin-only** (`COLLEGE_ADMIN` / `ADMIN`) to grant the campus trust badge (`verified: true`, `verificationStatus: 'VERIFIED'`). It is separate from student email ownership (`emailVerified`).

---

## 5. Faculty Invitations & Password Recovery (`POST /api/auth/account-link`)

All tokens live in `<APP_URL>/account-access#<64-char-hex-token>`, stored only as SHA-256 hashes, single-use, with TTL `48h` (invites) and `30m` (password resets).

- `POST /api/institution/faculty-invites` (admin only): returns `200 { success, message, data: { email, expiresAt } }`.
- `POST /api/auth/recovery` (public, anti-enumeration): returns generic `200`; `60s` per-email cooldown.
- `POST /api/auth/account-link` (`{ token, password }`, `12–72` chars, non-demo): now returns specific error codes: `TOKEN_INVALID_FORMAT`, `WEAK_PASSWORD`, `TOKEN_INVALID`, `TOKEN_ALREADY_USED`, `TOKEN_EXPIRED`, `ACCOUNT_UNAVAILABLE`, `EMAIL_ALREADY_EXISTS` (`409`), `RATE_LIMITED` (`429`).

---

## 6. First Administrator Provisioning & Database Migration

### Provision First Admin on a Fresh Database
Never hardcode or pass passwords as CLI arguments. Pass `ADMIN_PASSWORD` via environment variable (`12–72` chars, unique):

```bash
ADMIN_PASSWORD="<strong-unique-password>" \
  npm run create-admin -- --create \
  --email "principal@rvce.edu.in" \
  --name "Campus Administrator" \
  --department "Administration" \
  --role COLLEGE_ADMIN \
  --institution-id inst_rvce
```

- Pass `--role ADMIN` for a global platform administrator.
- Refuses duplicate emails and refuses creating additional admins unless `--allow-additional` is explicitly passed.
- Existing promotion mode remains supported: `npm run create-admin -- <email> [--role ADMIN|COLLEGE_ADMIN]` (bumps `sessionVersion` to force fresh sign-in).

### Existing Database Migration Path
Migrations in `server/src/db/sqlite.ts` run automatically and idempotently on startup (`PRAGMA user_version` `1` → `2`):
1. Adds `created_at INTEGER NOT NULL DEFAULT 0` to `account_links` if missing.
2. Adds index `account_links_email_kind ON account_links(lower(email), kind, used)`.
3. Backfills every existing user lacking `emailVerified` with `emailVerified: true` and `emailVerifiedAt: createdAt` so **zero existing accounts are locked out**.
4. Increments `metadata.revision` only when rows change.

### Required Production Environment Variables
- `NODE_ENV=production`
- `APP_URL=https://<your-domain>` (must be HTTPS in production)
- `CAMPUS_CONNECT_DATABASE=/var/data/campus-connect.sqlite` (persistent disk path)
- `CAMPUS_CONNECT_DATA_FILE=<initial-seed-json>` (only read on first import into empty DB)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (unique, `>= 32` chars each)
- `ALLOWED_EMAIL_DOMAIN=rvce.edu.in`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `CORS_ORIGINS` (comma-separated allowed origins when frontend is hosted separately)
