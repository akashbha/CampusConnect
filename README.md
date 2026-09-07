# Campus Connect — RVCE Inter-Department Collaboration Platform

Campus Connect is a verified university collaboration platform engineered for students, faculty mentors, and academic administrators (Principal, Deans, HODs) across engineering departments.

---

## 🚀 Key Features

- **Department HODs Council & Institutional Governance**: Official directory of all academic branches, student/faculty metrics, live synergy matrix, and administrative circulars broadcasting.
- **Role-Aware Portals**:
  - **Student Portal**: Skill matching, project recruitment, collaboration applications, and notifications.
  - **Faculty Mentor Portal**: Sponsoring research capstones, reviewing student applications, and mentoring.
  - **Principal & Administration Portal**: VTU USN audits, circulars broadcast, and interdisciplinary analytics.
- **Real-Time Messaging & Sockets**: Instant project discussions and messaging powered by Socket.io.
- **Smart Skill Matching**: Interdisciplinary recommendations across RVCE departments.
- **Hackathons & Campus Events**: Multi-department team formation and events calendar.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts, Canvas-Confetti
- **Backend**: Node.js, Express, Socket.io, TypeScript (`tsx`), `esbuild`
- **Build**: Vite + esbuild bundling to self-contained `dist/server.cjs`

---

## 💻 Local Development Setup

### 1. Prerequisites
- Node.js (v18 or higher recommended)
- npm or yarn or pnpm

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Variables
Copy `.env.example` to `.env` (optional, default fallbacks are provided for local dev):
```bash
cp .env.example .env
```

### 4. Start Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

### 5. Production Build & Run
```bash
npm run build
npm start
```

---

## 📦 How to Push to GitHub

### Option A: Using Google AI Studio UI (Easiest)
1. In the top-right header or Settings menu of Google AI Studio, look for the **Export** / **GitHub** button.
2. Select **Export to GitHub**.
3. Authorize your GitHub account and choose a new or existing repository.
4. AI Studio will automatically push the entire codebase and commit history to your repository.

### Option B: Using Git CLI (Manual)
1. Initialize git and make your initial commit:
   ```bash
   git init
   git add .
   git commit -m "feat: Initial commit of Campus Connect platform"
   ```
2. Create a new repository on [GitHub](https://github.com/new).
3. Link your remote and push:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/<YOUR-REPO-NAME>.git
   git push -u origin main
   ```

---

## 🌐 Deploy to Any Platform

### 1. Deploying to Render (Recommended - Free & Easy)
1. Go to [Render.com](https://render.com) and click **New +** → **Web Service**.
2. Connect your GitHub repository.
3. Configure the settings:
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
4. Under **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - Any custom variables from `.env.example` (such as `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY` if using AI).
5. Click **Deploy Web Service**. Render provides automatic HTTPS and custom domains.

---

### 2. Deploying to Railway
1. Go to [Railway.app](https://railway.app) and create a **New Project**.
2. Select **Deploy from GitHub repo** and pick your repository.
3. Railway automatically detects Node.js.
4. Set Build Command: `npm run build` and Start Command: `npm run start`.
5. Under service settings, generate a domain.

---

### 3. Deploying to Google Cloud Run (Direct Container)
1. Build and deploy using Google Cloud SDK:
   ```bash
   gcloud run deploy campus-connect \
     --source . \
     --platform managed \
     --region asia-south1 \
     --allow-unauthenticated \
     --port 3000
   ```

---

### 4. Deploying with Docker (Any VPS / Server)
A multi-stage `Dockerfile` is included in the project:
```bash
docker build -t campus-connect .
docker run -p 3000:3000 -e NODE_ENV=production campus-connect
```
