# AdmitAI Free-Tier Deployment Guide

> **Repository Privacy:** Keep the GitHub repository **Private**. Never commit `.env` or any MongoDB URI, `JWT_SECRET`, or `ML_SERVICE_API_KEY`.

## Architecture
- **Frontend (`frontend/`):** React + Vite static site hosted on **Vercel** (Hobby free tier)
- **Backend (`backend/`):** Node.js/Express API hosted on **Render** (Free Web Service)
- **ML Service (`ml_service/`):** FastAPI inference service hosted on **Render** (Free Web Service, installing slim `ml_service/requirements-serve.txt` — no TensorFlow!)
- **Database:** **MongoDB Atlas** (Free M0 cluster)

## Measured Free-Tier Limits & Runtime Fit
- **Render Free Web Service:** 512 MB RAM, 0.1 CPU, spins down after 15 min idle (~50–60s cold start).
- **Measured `ml_service` RAM (`requirements-serve.txt`, serving `LASSO`):** verified well under 512 MB (full metrics in handover notes).
- **Internal Auth:** Express authenticates every request to FastAPI via the `X-Internal-API-Key` header (`ML_SERVICE_API_KEY`). FastAPI rejects missing or invalid keys with HTTP `401`.
- **Cold-Start Handling:** Express retries idempotent `GET` calls once with 65–90s timeouts; the React UI displays a *"Waking up server…"* status banner after 3.5s.

## Step 1: Push to a Private GitHub Repository
1. Create a **Private** repository on GitHub (do **not** initialize with README/.gitignore).
2. Push your local commits:
   ```powershell
   git remote add origin https://github.com/<your-org-or-user>/<private-repo>.git
   git branch -M main
   git push -u origin main
   ```
3. Verify `.env` is NOT present on GitHub.

## Step 2: MongoDB Atlas Setup
1. Open your Atlas cluster → **Network Access** → allow `0.0.0.0/0` (Render free tier uses dynamic outbound IPs) or your specific outbound IP list if upgrading later.
2. Keep your database user strong and store the connection string only in Render environment variables (`MONGODB_URI`).

## Step 3: Deploy Backend & ML Service on Render
Option A — **Blueprint (`render.yaml`)**:
1. In Render Dashboard → **New → Blueprint** → connect your private GitHub repository.
2. Render creates `admitai-ml` and `admitai-api` from [`render.yaml`](../render.yaml).
3. Generate two strong secrets locally:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ML_SERVICE_API_KEY
   ```
4. Set environment variables in Render Dashboard:
   - **`admitai-ml`:**
     - `ML_REQUIRE_API_KEY` = `true`
     - `ML_SERVICE_API_KEY` = `<shared secret>`
     - `ML_CORS_ORIGINS` = `https://<admitai-api>.onrender.com`
   - **`admitai-api`:**
     - `MONGODB_URI` = `<Atlas URI with /admitai>`
     - `JWT_SECRET` = `<48-byte hex secret>`
     - `ML_SERVICE_URL` = `https://<admitai-ml>.onrender.com`
     - `ML_SERVICE_API_KEY` = `<exact same shared secret>`
     - `CLIENT_ORIGIN` = `https://<your-app>.vercel.app`
     - `CORS_ALLOWED_ORIGINS` = `https://<your-app>.vercel.app`

## Step 4: Deploy Frontend on Vercel
1. In Vercel Dashboard → **Add New Project** → import your private GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (Build: `npm run build`, Output: `dist`).
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<admitai-api>.onrender.com/api`
5. [`frontend/vercel.json`](../frontend/vercel.json) handles SPA route rewrites so refreshing nested routes works cleanly.

## Step 5: Seed Admin Account (One-Time)
From your local machine pointing at Atlas:
```powershell
cd backend
npm run seed:admin
```
Then remove or rotate `SEED_ADMIN_PASSWORD` if desired.
