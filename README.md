# Campus Connect — Cross-Department Collaboration, Mentoring & Official Circulars Platform

> **R.V. College of Engineering (RVCE) Project:** Campus Connect is a full-stack university platform for cross-department collaboration, peer discovery, faculty mentoring, academic counselling, campus life, and official institutional announcements.

Campus Connect unifies Student, Faculty Mentor, Institution Administration, and Global Admin portals in a single TypeScript codebase.

---

## Key Features

### 1. Official Announcements & Circulars Governance
- **Publisher Authority System:** `11` backend-enforced permissions (`announcement.create`, `announcement.publish`, `announcement.edit.own`, `announcement.edit.any`, `announcement.delete`, `announcement.cancel`, `announcement.schedule`, `announcement.publish.institution`, `announcement.publish.department`, `announcement.view.analytics`, `announcement.manage.publishers`) across official designations.
- **6-State Lifecycle & IST Scheduling:** `DRAFT`, `SCHEDULED`, `PUBLISHED`, `CANCELLED`, `EXPIRED`, and `ARCHIVED` managed by a backend `15s` `Asia/Kolkata` (`+05:30`) scheduler (`startAnnouncementScheduler`).
- **Audience Targeting & Attachments:** Institution-wide, faculty-only, combined student/faculty, department-scoped (enforced for HODs), academic year, program, and student-group targeting with magic-byte validated PDF, image, DOC/DOCX, and TXT attachments (up to `10 MB`). Attachments are re-validated on create and edit.
- **Batched Dispatch & Audit Trail:** Non-blocking `50`-user chunked notifications via Socket.IO + database persistence with duplicate suppression, immutable audit diffs, separate read tracking (`/:id/read`), and explicit acknowledgement (`/:id/acknowledge`) with live analytics.

### 2. Cross-Department Matching & Request-Gated Chat
- **6-Factor Matching Engine (`server/src/services/matchingEngine.ts`):** Scores compatibility (`0–99%`) across skill overlap/complementarity, open project alignment, shared interests, availability, cross-department diversity, and community reputation.
- **Request-Gated Collaboration:** Structured proposals (`POST /api/requests` → `PATCH /api/requests/:id/accept`) unlock direct messaging, with duplicate pending (`409`), 7-day rejection cooldown (`429`), and project-ownership checks.
- **Real-Time Socket.IO Communication (`server/src/sockets/socketHandler.ts`):** Strictly JWT-authenticated rooms (`conversation:<id>`), online presence, typing indicators, participant-verified read receipts, and automatic reconnect/token refresh.

### 3. Role-Based Portals, Counselling & Campus Life
- Dedicated role portals (`/login`, `/student/*`, `/professor/*`, `/institution/*`, `/admin/*`) plus a dev-only Demo Login Sandbox (`/demo-login`, disabled in production).
- Academic counselling allocation (`1–50` students per professor, configurable by admins), mentor dashboards, mentee profiles, concerns, action items, and confidential faculty assessment notes (stripped from student responses).
- Research opportunities and applications (`server/src/routes/research.ts`) with institution scoping, faculty/admin authorization, and allowlisted updates.
- Campus life feed (`server/src/routes/campus.ts`) stored in dedicated SQLite tables with 24-hour Campus Stories (`src/components/campus/StoriesTray.tsx`), polls, build rooms, tasks, notes, office-hour slots, mentions, blocks, and moderation reports.

### 4. Security & Account Recovery
- Dual-token JWT session model (`15m` in-memory access token + `7d` `httpOnly`, `sameSite: strict` refresh cookie) with `sessionVersion` revocation on logout and password reset.
- Single-use, SHA-256 hashed faculty invite (`48h`) and password recovery (`30m`) links carried in URL fragments (`#token`).
- `bcryptjs` password hashing, institution-scoped authorization, centralized `sanitizeUser()` stripping `passwordHash`/`sessionVersion`, origin-checked CORS/Socket.IO, security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), and sliding-window rate limiting.

---

## Tech Stack

| Layer | Technologies (`package.json`) |
| :--- | :--- |
| **Frontend** | React `19`, TypeScript `~5.8.2` (`strict: true`), React Router `^7.18.3`, Tailwind CSS `^4.1.14`, Recharts `^3.10.1`, Lucide React |
| **Backend** | Node.js `>=22.15.0`, Express `^4.21.2`, Socket.IO `^4.8.3`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `dotenv`, `nodemailer` |
| **Persistence** | Node built-in SQLite (`node:sqlite`, WAL + `FULL` sync durability) in `server/src/db/sqlite.ts` — see [DATABASE.md](DATABASE.md) |
| **Build & Tooling** | Vite `^6.2.3`, `tsx` `^4.21.0`, `esbuild` `^0.25.0` (bundled backend to `dist-server/server.cjs`) |

---

## Repository Structure

```text
campus-connect/
├── server.ts                        # Express + Socket.IO + Vite/dist entrypoint
├── render.yaml                      # Single-service Render deployment blueprint (persistent SQLite disk)
├── vercel.json                      # Static Vite frontend config (requires separate backend + VITE_API_URL)
├── server/src/
│   ├── db/sqlite.ts                 # Built-in node:sqlite WAL store & account_links table
│   ├── db/store.ts                  # In-memory domain store, sanitization & dev seed data
│   ├── routes/
│   │   ├── api.ts                   # Auth, users, matching, projects, requests, events, reports, admin & chat
│   │   ├── announcements.ts         # Official Announcements, publishers, uploads & analytics
│   │   ├── accounts.ts              # Faculty invites & password recovery links
│   │   ├── campus.ts                # Normalized SQLite tables for Campus Life feed
│   │   ├── counselling.ts           # Counselling allocation, sessions, action items, concerns & notes
│   │   └── research.ts              # Research opportunities & applications
│   ├── services/                    # announcementService.ts & matchingEngine.ts
│   ├── sockets/socketHandler.ts     # JWT-authenticated Socket.IO handler
│   └── utils/                       # auth.ts, httpHelpers.ts & mailer.ts
├── src/                             # React 19 SPA (routes, contexts, components, pages, utils)
├── scripts/
│   ├── create-admin.ts              # CLI helper to promote an admin account
│   ├── test-accounts.ts             # SQLite migration, invite & password-reset tests
│   ├── test-campus.ts               # Campus life rooms, isolation, polls & story expiry tests
│   ├── test-announcements.ts        # 16 Official Announcements & auth regression tests
│   ├── test-security.ts             # 14 security/regression tests (HTTP + Socket.IO)
│   ├── test-counselling.ts          # 5 counselling RBAC & incremental SQLite rollback tests
│   └── test-e2e.ts                  # 8 full-stack E2E & Socket.IO chat walkthrough tests
├── DATABASE.md                      # SQLite persistence, backup & SMTP setup guide
└── public/                          # rvce-logo.png, manifest.webmanifest, PWA icons, assets/ & reactions/
```

---

## Local Development Setup

### Prerequisites
- **Node.js `22.15.0` or later** (required for Node's built-in `node:sqlite` module) and **npm**

### Install & Configure
```bash
npm install
cp .env.example .env
```
See `.env.example` and [DATABASE.md](DATABASE.md) for `CAMPUS_CONNECT_DATABASE`, `CAMPUS_CONNECT_DATA_FILE`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_URL`, `VITE_API_URL` (optional, only for split frontend/backend deploys), `CORS_ORIGINS`, `ALLOWED_EMAIL_DOMAIN`, and SMTP settings.

### Start Dev Server
Linux / macOS:
```bash
DISABLE_HMR=true npm run dev
```
Windows PowerShell:
```powershell
$env:DISABLE_HMR='true'; npm run dev
```
Open **http://localhost:3000** (`GET /api/health`, `GET /api/health/ready`).

### Typecheck, Tests & Production Build
```bash
# Static strict typecheck (tsc --noEmit)
npm run lint

# Run all 6 isolated integration, security & E2E test suites
npm test

# Run an individual suite
npm run test:accounts
npm run test:campus
npm run test:announcements
npm run test:security
npm run test:counselling
npm run test:e2e

# Build frontend (dist/) and bundle server (dist-server/server.cjs)
npm run build

# Start production server (requires NODE_ENV=production, strong JWT secrets, and persistent DB path)
npm start
```

---

## Deployment Notes

- **Recommended (All-in-One):** Deploy as a **single persistent Node.js `>=22.15.0` process** with persistent disk storage (e.g., Render using `render.yaml`, Railway, Fly.io, or a VM). This keeps Express REST routes, stateful Socket.IO WebSockets, the 15-second announcement scheduler, and SQLite WAL on one host.
- **Split Hosting (Optional):** If hosting the static Vite frontend on Vercel (`vercel.json`), deploy the backend separately on a persistent Node host, set `VITE_API_URL` on Vercel to the backend origin, and add the Vercel origin to `CORS_ORIGINS` on the backend.
- See [DATABASE.md](DATABASE.md) for backups, SMTP configuration, and production setup rules.
