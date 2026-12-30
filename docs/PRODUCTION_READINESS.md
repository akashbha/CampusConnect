# Campus Connect — Production Readiness & Operations Guide

Branch: `feature/production-readiness` (built on `feature/onboarding-ui` / `feature/verified-onboarding`).

---

## 1. Environment Configuration

Copy `.env.example` to `.env` (or configure secrets in your hosting dashboard). **Never commit `.env` or real credentials.**

| Variable | Required in Prod | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | Set to `production` |
| `PORT` | Optional | Defaults to `3000` |
| `TRUST_PROXY` | Recommended | `1` behind Render/Railway/Nginx so `req.ip` rate limiting uses the real client IP; `false` if exposed directly |
| `APP_URL` | Yes | Public **HTTPS** origin (e.g., `https://campus.rvce.edu.in`). Used for email verification, faculty invite, and password reset links |
| `CORS_ORIGINS` | If split deploy | Comma-separated allowed frontend origins (e.g., `https://campus.vercel.app`). Same-origin is always allowed |
| `CAMPUS_CONNECT_DATABASE` | Yes | Absolute path on persistent disk (e.g., `/var/data/campus-connect.sqlite`) |
| `CAMPUS_CONNECT_DATA_FILE` | First boot only | Optional JSON import for a clean initial database. Production **refuses** `.campus_connect_data.json` unless `ALLOW_DEMO_SEED_IN_PRODUCTION=true` |
| `CAMPUS_CONNECT_BACKUP_DIR` | Optional | Default output directory for `npm run backup` (defaults to `./backups`) |
| `JWT_ACCESS_SECRET` | Yes | Random secret, ≥ 32 characters, **distinct** from refresh secret |
| `JWT_REFRESH_SECRET` | Yes | Random secret, ≥ 32 characters, **distinct** from access secret |
| `ALLOWED_EMAIL_DOMAIN` | Yes | Institutional domain (e.g., `rvce.edu.in`) |
| `SMTP_HOST` | Yes | SMTP server hostname |
| `SMTP_PORT` | Yes | `587` (STARTTLS) or `465` (implicit TLS) |
| `SMTP_USER` | Yes | SMTP authentication username |
| `SMTP_PASS` | Yes | SMTP authentication password / API key |
| `EMAIL_FROM` | Yes | Verified sender address (e.g., `"Campus Connect" <noreply@rvce.edu.in>`) |

Generate strong JWT secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

---

## 2. First-Time Production Deployment Checklist

1. Attach a **persistent disk** mounted at `/var/data` (see `render.yaml`).
2. Set `CAMPUS_CONNECT_DATABASE=/var/data/campus-connect.sqlite` and all required environment variables above.
3. Run the **first administrator bootstrap** (password via env var, never CLI args):
   ```bash
   ADMIN_PASSWORD="<unique-12+-char-password>" \
     npm run create-admin -- --create \
     --email "admin@rvce.edu.in" \
     --name "Campus Administrator" \
     --department "Administration" \
     --role COLLEGE_ADMIN \
     --institution-id inst_rvce
   ```
4. Verify health endpoints after boot:
   - `GET /api/health` → `200 { status: "ok", ... }` (liveness)
   - `GET /api/health/ready` → `200 { status: "ready", database: "connected", schemaVersion: 2, revision: ... }` (executes a live SQLite `SELECT 1` probe; returns `503` if SQLite is unavailable)
5. Graceful shutdown: `SIGTERM` and `SIGINT` close Socket.IO, drain HTTP connections, checkpoint SQLite WAL (`PRAGMA wal_checkpoint(TRUNCATE)`), and close the DB cleanly.

---

## 3. Verifying a Real SMTP Provider (Before Launch)

Automated tests (`test:onboarding`) verify email delivery, single-use SHA-256 tokens, expiration, cooldowns, and rollback using a local TCP/SMTP capture server (`127.0.0.1:0`). **No real emails are sent during automated tests.**

Before inviting real students:
1. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and an **HTTPS** `APP_URL`.
2. Ensure SPF, DKIM, and DMARC DNS records are configured for your sender domain.
3. Test one student signup, one verification resend, one faculty invitation, and one password reset against an authorized test inbox, confirming:
   - Links open over HTTPS with `#<64-char-hex-token>` fragment.
   - Expired/reused links show the appropriate recovery UI.
   - Deliverability avoids spam folders.

---

## 4. Database Migrations, Backup & Restore

- **Migrations:** Run automatically and idempotently on startup (`PRAGMA user_version` `1 → 2`). Existing users lacking `emailVerified` are backfilled as `emailVerified: true` so no existing accounts are locked out.
- **Online Backup** (safe under active WAL mode using SQLite `VACUUM INTO` into a temp file, verified with `PRAGMA integrity_check`, then renamed into place; **refuses to overwrite existing backup files**):
  ```bash
  npm run backup -- --db /var/data/campus-connect.sqlite --dir /var/data/backups
  ```
- **Verify a Backup:**
  ```bash
  npm run backup -- --verify /var/data/backups/<file>.sqlite
  ```
- **Safe Restore Procedure** (never restore over a running database or delete live WAL/SHM files):
  1. Stop the application cleanly (`SIGTERM`) so SQLite checkpoints WAL and closes (`-wal`/`-shm` sidecars are removed by SQLite on clean shutdown).
  2. Verify the backup file first with `--verify`.
  3. Restore to the target path. If replacing an existing file, pass `--force`; the script refuses if `-wal`, `-shm`, or `-journal` sidecars exist or if another process holds a lock, creates a verified `.pre-restore-<timestamp>.sqlite` safety copy, swaps via a verified temp file, and attempts automatic rollback from the safety copy if post-swap verification fails:
     ```bash
     npm run backup -- --restore /var/data/backups/<file>.sqlite --to /var/data/campus-connect.sqlite --force
     ```
  4. Restart the application and confirm `GET /api/health/ready` returns `200 { status: "ready", database: "connected" }`.
- **Recommended Schedule:** Daily automated backups copied off-host (object storage) with periodic restore drills.

---

## 5. Production Hardening Added in This Branch

- **Server (`server.ts`):** Live SQLite `SELECT 1` probe in `/api/health/ready`, `TRUST_PROXY` support, HSTS header in production, 500 error masking in production, graceful `SIGTERM`/`SIGINT` shutdown with WAL checkpoint.
- **Auth & Sessions (`server/src/utils/auth.ts`, `server/src/routes/api.ts`):** Rejects identical `JWT_ACCESS_SECRET === JWT_REFRESH_SECRET` in production; async `bcryptjs.compare()` for non-blocking login; rate limiting on login (per-IP flood cap + per-`(ip, email)` brute-force cap), register, and refresh; blocks demo passwords in production.
- **Seed Safety (`server/src/db/store.ts`):** Production refuses to silently fall back to `.campus_connect_data.json` or import the demo dataset without explicit `ALLOW_DEMO_SEED_IN_PRODUCTION=true`.
- **Socket.IO (`server/src/sockets/socketHandler.ts`):** Rejects query-string JWT tokens in production; scopes `user:presence` and `presence:list` to the user's institution room; re-verifies sender `status === 'ACTIVE'` on `message:send`; deduplicates `message:new` across conversation and personal rooms via chained `io.to(...)` so each connected tab receives exactly one event per message.
- **Upload Validation (`server/src/routes/campus.ts`):** Enforces magic-byte verification via `imageAttachment()` in addition to MIME header and size checks.
- **Deployment (`render.yaml`, `.env.example`):** Removed demo seed reference from `render.yaml`; added `APP_URL`, `TRUST_PROXY`, and full SMTP env vars.

---

## 6. Local Load Test Results (`npm run test:load`)

Measured locally on Windows 11 / Node `v22.15.0` against an isolated SQLite database seeded with **250 verified students** (after switching login verification to async `bcryptjs.compare()`):

| Scenario | Concurrency | Requests | Errors | Error % | Throughput (req/s) | p50 (ms) | p95 (ms) | Max (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Authenticated Reads (50) | 50 | 50 | 0 | 0% | 389.7 | 111.0 | 114.3 | 114.6 |
| Authenticated Reads (100) | 100 | 100 | 0 | 0% | 588.7 | 123.0 | 158.2 | 162.5 |
| Authenticated Reads (250) | 250 | 250 | 0 | 0% | 775.4 | 196.2 | 297.6 | 305.3 |
| Concurrent Logins (50) | 50 | 50 | 0 | 0% | 11.9 | 4188.3 | 4189.5 | 4189.6 |
| Concurrent Logins (100) | 100 | 100 | 0 | 0% | 12.0 | 7284.3 | 8364.6 | 8365.4 |
| Mixed Feed / Upload / Read (50) | 50 | 50 | 0 | 0% | 429.8 | 110.8 | 113.9 | 114.4 |
| Announcement Dispatch + 50 Reads | 51 | 51 | 0 | 0% | 211.3 | 234.6 | 236.9 | 241.2 |
| Socket.IO Chat Burst (20 msgs) | 2 | 20 | 0 | 0% | 77.6 | 256.8 | 257.2 | 257.6 |

- **Socket.IO notifications delivered:** `20 / 20`
- **Post-load SQLite integrity:** `ok`
- **Process memory:** `132 MB RSS` / `29 MB heapUsed` (`736 KB` DB file)

### Observed Limitations & Next Scaling Steps
1. **Single-process SQLite architecture:** Run **one** Node.js process per SQLite database. Horizontal multi-instance scaling requires migrating to PostgreSQL and a Redis Socket.IO adapter.
2. **Bcrypt login throughput (~12 logins/sec/process):** Pure-JS `bcryptjs` (cost 10) is CPU-bound on one thread. Moving password hashing to `node:crypto.scrypt` or native bcrypt across worker threads would scale simultaneous login spikes across CPU cores.
3. **In-memory store & rate-limit maps:** Current domain collections stay in memory and write changes via JSON snapshots + SQLite `SAVEPOINT`. Suitable for a single campus (~hundreds of concurrent active users), not multi-region traffic.
4. **Live SMTP & HTTPS hosting:** Real provider delivery, TLS termination, and external object storage (for larger media uploads beyond base64 payloads) still require configuration during actual deployment.
5. **Node SQLite experimental warning:** Node 22.15 logs `ExperimentalWarning: SQLite is an experimental feature`.
