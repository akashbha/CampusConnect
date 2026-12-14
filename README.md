# Campus Connect — RVCE Cross-Department Collaboration, Mentoring & Official Circulars Platform

> **Academic Student Project Notice:** This repository contains a full-stack university student project developed for the **MCA261IA — Full Stack Application Development (Experiential Learning)** course at **R.V. College of Engineering® (RVCE), Bengaluru**.

Campus Connect is a centralized, mobile-compatible full-stack academic platform built on a strict **Model–View–Controller (MVC)** separation for students, faculty mentors, and institutional authorities at RVCE. It combines cross-department peer discovery, **"Trust Before Contact"** request-gated real-time messaging, faculty academic mentoring/counselling workflows, and an auditable **Official Announcements & Circulars** governance subsystem.

---

## Project & Team Details

| Field | Details |
| :--- | :--- |
| **Project Title** | Campus Connect — RVCE Cross-Department Collaboration, Mentoring & Official Circulars Platform |
| **Course** | III Semester MCA — Experiential Learning (`MCA261IA`: Full Stack Application Development) |
| **Institution** | Department of Master of Computer Applications (MCA), R.V. College of Engineering®, Bengaluru – 560059 |
| **Students** | Akash Gurusiddappa Bhagoji (`1RV25MC006`) & Anmol Jain (`1RV25MC009`) |
| **Project Guide** | Dr. R. Savitha, Assistant Professor, Department of MCA, RVCE |
| **Documentation** | [Campus_Connect_Experiential_Learning_Report.docx](./Campus_Connect_Experiential_Learning_Report.docx) |
| **Repository** | https://github.com/akashbha/CampusConnect |

---

## Key Features Implemented

### 1. Official Announcements & Circulars Governance
- **Publisher Authority System:** `11` backend-enforced permissions (`announcement.create`, `announcement.publish`, `announcement.edit.own`, `announcement.edit.any`, `announcement.delete`, `announcement.cancel`, `announcement.schedule`, `announcement.publish.institution`, `announcement.publish.department`, `announcement.view.analytics`, `announcement.manage.publishers`) across official designations (`Principal`, `Dean Academics`, `Dean Student Affairs`, `Dean Research`, `Registrar`, `Examination Controller`, `HOD`, `Authorized College Administrator`).
- **6-State Lifecycle & IST Scheduling:** `DRAFT`, `SCHEDULED`, `PUBLISHED`, `CANCELLED`, `EXPIRED`, and `ARCHIVED` managed by a backend `15s` `Asia/Kolkata` (`+05:30`) scheduler (`startAnnouncementScheduler`).
- **Audience Targeting & Attachments:** Institution-wide, faculty-only, combined student/faculty, branch-scoped (enforced for HODs), academic year, program, and student-group targeting with magic-byte validated PDF, image, DOC/DOCX, and TXT attachments (up to `10 MB`).
- **Batched Notification & Audit Trail:** Non-blocking `50`-user chunked dispatch via `Socket.IO` + database notifications with duplicate suppression, immutable before/after audit diffs, separate read tracking (`/:id/read`), and explicit mandatory student acknowledgement (`/:id/acknowledge`) with live analytics.

### 2. Cross-Department Matching & "Trust Before Contact" Chat
- **6-Factor Weighted Matching Engine (`server/src/services/matchingEngine.ts`):** Computes match percentages and human-readable compatibility reasons across domain overlap, complementary technical skills, intent, goal alignment, availability, and academic year proximity.
- **Request-Gated Collaboration (`POST /api/requests` -> `PATCH /api/requests/:id/accept`):** Students exchange structured proposals before direct messaging unlocks, backed by pending duplicate (`409`) and 7-day rejection cooldown (`429`) guards.
- **Real-Time Socket.IO Communication (`server/src/sockets/socketHandler.ts`):** Room-isolated team messaging (`conversation:<id>`), online presence tracking, typing indicators, read receipts, and toast notifications.

### 3. Role-Based Portals & Academic Counselling
- **Dedicated Role Portals (`/login`, `/demo-login`, `/register`):** Separate entry flows and role-protected dashboards for Students, Faculty Mentors, and Institution Administrators (including a 1-click Demo Sandbox for academic evaluation).
- **Counselling & Mentorship Tracking:** Dedicated workflows for counsellors (`/professor/counselling`), mentee profiles, student counsellor views (`/student/counsellor`), and administrative cohort distribution (`/institution/counselling`).
- **Mobile-Compatible Responsive UI:** Built with a `100dvh` viewport shell, fixed 5-tab mobile bottom navigation (`MobileBottomNav.tsx`), expandable mobile navbar search, bottom-sheet modals, and card-based responsive tables.

### 4. Security & Authentication
- Dual-token JWT session model (`15m` in-memory access tokens paired with `7d` `httpOnly` refresh cookies).
- `bcryptjs` password hashing, institution scoping (`normalizeInstitutionId`), suspended-account rejection (`HTTP 403`), and sliding-window rate limiting on sensitive announcement endpoints.

---

## Tech Stack

| Layer | Technologies (`package.json`) |
| :--- | :--- |
| **Frontend (View)** | React `19`, TypeScript `~5.8.2`, React Router `^7.18.3`, Tailwind CSS `^4.1.14`, Motion `^12.23.24`, Recharts `^3.10.1`, Lucide React |
| **Backend (Controller)** | Node.js, Express `^4.21.2`, Socket.IO `^4.8.3`, JSON Web Token (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `nodemailer` |
| **Persistence (Model)** | File-backed `DatabaseStore` (`server/src/db/store.ts` syncing `.campus_connect_data.json` for zero-setup student portability) |
| **Build & Tooling** | Vite `^6.2.3`, `tsx` `^4.21.0`, `esbuild` `^0.25.0` (single-bundle backend output to `dist/server.cjs`) |

---

## Repository Structure

```text
campus-connect/
├── server.ts                              # Unified Express 4 + Socket.IO + Vite/dist entrypoint
├── server/src/
│   ├── db/store.ts                        # DatabaseStore entity persistence & RVCE seed data
│   ├── routes/
│   │   ├── api.ts                         # Auth, matching, projects, requests, counselling & chat APIs
│   │   └── announcements.ts               # Official Announcements, publishers, attachments & analytics APIs
│   ├── services/
│   │   ├── announcementService.ts         # 11-permission resolver, 15s scheduler, batch dispatch & audit logs
│   │   └── matchingEngine.ts              # 6-factor interdisciplinary peer scoring engine
│   ├── sockets/socketHandler.ts           # Authenticated Socket.IO rooms, presence, typing & messaging
│   └── utils/                             # JWT auth helpers (auth.ts) & SMTP/Ethereal mailer (mailer.ts)
├── src/
│   ├── App.tsx                            # Public, student, faculty, admin & announcement routes + guards
│   ├── api/client.ts                      # Fetch wrapper with Bearer JWT & silent refresh retry
│   ├── contexts/                          # AuthContext.tsx & SocketContext.tsx
│   ├── components/
│   │   ├── announcements/                 # AnnouncementEditorModal, DetailModal & AnalyticsModal
│   │   ├── layout/                        # AppLayout, Navbar, Sidebar & MobileBottomNav
│   │   └── ...                            # Collaboration, discovery, opportunity & notification widgets
│   ├── pages/                             # Landing, Portals, Discover, Projects, Requests, Messages, Announcements
│   └── shared/                            # Shared domain TypeScript interfaces (types.ts) & constants
├── scripts/
│   ├── create-admin.ts                    # CLI helper to provision institutional admin accounts
│   └── test-announcements.ts              # 13-case automated Official Announcements integration test suite
├── public/assets/                         # Institutional logo & redesigned hero banner assets
└── Campus_Connect_Experiential_Learning_Report.docx
```

---

## Local Development Setup

### 1. Prerequisites
- **Node.js** `v18+` (LTS v20+ recommended) and **npm**

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables (Optional for Local Dev)
Default fallbacks are provided for local evaluation; to customize secrets or SMTP credentials, copy `.env.example`:
```bash
cp .env.example .env
```

### 4. Start Development Server
On Linux/macOS:
```bash
DISABLE_HMR=true npm run dev
```
On Windows PowerShell:
```powershell
$env:DISABLE_HMR='true'; npm run dev
```
> **Note:** `DISABLE_HMR=true` prevents Vite's file watcher from reloading the browser when presence/session writes update `.campus_connect_data.json`.

Open **http://localhost:3000** in your browser.
- Health probes: `GET /api/health` and `GET /api/health/ready`
- Key views: `/`, `/login`, `/demo-login`, `/announcements`, `/announcements/manage`

### 5. Typecheck, Integration Tests & Production Build
```bash
# TypeScript static type check
npm run lint

# Automated Official Announcements & Circulars integration suite (13 tests)
npx tsx scripts/test-announcements.ts

# Build frontend (dist/) and bundle server (dist/server.cjs)
npm run build

# Start production server
npm start
```

---

## Deployment

Because Campus Connect combines Express REST routes, a stateful Socket.IO WebSocket server, and a 15-second background scheduler in `server.ts`, deploy it on a persistent Node.js host (`npm install && npm run build` -> `npm start`), such as Render, Railway, or a Linux/Windows VM, setting `NODE_ENV=production` and strong `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` environment variables.
