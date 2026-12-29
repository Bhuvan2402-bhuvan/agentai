# AdmitAI Free-Tier Deployment Guide

> **Repository Privacy:** Keep the GitHub repository **Private**. Never commit `.env`, MongoDB URIs, `JWT_SECRET`, `ML_SERVICE_API_KEY`, or admin passwords.

## Production Security Checklist (Use Brand-New Secrets!)
Do **not** reuse values from your local `f:\admit ai\.env`. Generate **brand-new** production secrets locally and paste them **only** into your Render / Vercel dashboards:

```powershell
# 1. Production JWT_SECRET (48 bytes hex)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 2. Production ML_SERVICE_API_KEY (32 bytes hex — identical in BOTH Render services)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Brand-new production Admin password (never share in chat or commit)
node -e "console.log('Adm!' + require('crypto').randomBytes(14).toString('hex'))"
```

## Architecture & Free-Tier Limits
| Tier | Provider | Free Limit (Checked Dec 2026) | Notes |
|---|---|---|---|
| Frontend (`frontend/`) | **Vercel Hobby** | Static Vite SPA hosting | `frontend/vercel.json` rewrites SPA routes to `index.html`. |
| Express API (`backend/`) | **Render Free Web Service** | 512 MB RAM, 0.1 CPU | Spins down after 15 min idle (~50–60s cold start). |
| FastAPI ML (`ml_service/`) | **Render Free Web Service** | 512 MB RAM, 0.1 CPU | Installs slim `requirements-serve.txt` (no TensorFlow); measured RSS **`209.9 MB`** after `/explain`. |
| Database | **MongoDB Atlas M0** | Free shared cluster | Restrict/manage Network Access & DB users in Atlas console. |

**Cold-start handling already built in:**
- Express (`backend/src/services/mlClient.js`): 75s `/predict`, 90s `/explain`, 65s other routes, 1 retry on transient GET wake-up errors (`502/503/504`).
- React UI (`frontend/src/services/api.js` + `Layout.jsx`): 95s/70s `AbortController` timeouts + *"Waking up server…"* banner after `3.5s`.

---

## Steps Requiring Your Login

### Step 1 — GitHub (Requires your GitHub login)
1. Sign in to GitHub and create a **new empty Private repository** (do not add README, `.gitignore`, or license).
2. Run locally:
   ```powershell
   cd "f:\admit ai"
   git remote add origin https://github.com/<your-username-or-org>/<private-repo>.git
   git branch -M main
   git push -u origin main
   ```
3. Confirm `.env` is **not** visible in the GitHub file tree.

### Step 2 — MongoDB Atlas (Requires your Atlas login)
1. Open **Database Access** → create or confirm a strong least-privilege database user (`readWrite` on `admitai`).
2. Open **Network Access** → allow `0.0.0.0/0` (needed because Render free tier uses dynamic outbound IPs).
3. Copy your `mongodb+srv://...` URI (targeting `/admitai`).

### Step 3 — Render (Requires your Render login)
1. Sign in to Render → **New → Blueprint** → authorize access to **only** your private GitHub repository.
2. Render reads [`render.yaml`](../render.yaml) and creates **`admitai-ml`** and **`admitai-api`**.
3. Set these `sync: false` environment variables in Render Dashboard:
   - **`admitai-ml`:**
     - `ML_REQUIRE_API_KEY` = `true`
     - `ML_SERVICE_API_KEY` = `<NEW production ML_SERVICE_API_KEY>`
     - `ML_CORS_ORIGINS` = `https://<admitai-api>.onrender.com`
   - **`admitai-api`:**
     - `MONGODB_URI` = `<Atlas URI ending with /admitai>`
     - `JWT_SECRET` = `<NEW production JWT_SECRET>`
     - `ML_SERVICE_URL` = `https://<admitai-ml>.onrender.com`
     - `ML_SERVICE_API_KEY` = `<EXACT SAME NEW production ML_SERVICE_API_KEY>`
     - `CLIENT_ORIGIN` = `https://<your-vercel-app>.vercel.app` (update after Step 4)
     - `CORS_ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app` (update after Step 4)
4. Wait until both services report **Live** and health checks pass (`/health` and `/api/health`).

### Step 4 — Vercel (Requires your Vercel login)
1. Sign in to Vercel → **Add New → Project** → import your private GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Confirm **Framework Preset: Vite**, Build Command: `npm run build`, Output Directory: `dist`.
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<admitai-api>.onrender.com/api`
5. Deploy, copy your `https://<your-vercel-app>.vercel.app` URL, then update `CLIENT_ORIGIN` and `CORS_ALLOWED_ORIGINS` on Render (`admitai-api`) and trigger a redeploy.

### Step 5 — Create Production Admin Account (One-Time, Local PowerShell)
Do not leave the admin password in Render or Git:
```powershell
cd "f:\admit ai\backend"
$env:MONGODB_URI="<your production Atlas URI>"
$env:SEED_ADMIN_EMAIL="admin@<your-domain-or-org>"
$env:SEED_ADMIN_PASSWORD="<NEW production admin password>"
npm run seed:admin
Remove-Item Env:MONGODB_URI, Env:SEED_ADMIN_PASSWORD
```
*(Optionally rotate or delete the old local dev `admin@admitai.local` account if sharing the same Atlas cluster for production.)*

### Step 6 — Post-Deploy Live End-to-End Check
Once live, share **only** your public Vercel URL (`https://<your-app>.vercel.app`) — never send passwords or `.env` values — to run end-to-end verification against the live site.
