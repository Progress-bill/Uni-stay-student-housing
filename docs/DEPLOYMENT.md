# Live Deployment Guide — GitHub + Neon Postgres + Cloudinary + Render

This guide walks through deploying **Off-Campus** live on **Render** connected to **GitHub**, **Neon Serverless Postgres**, and **Cloudinary**.

---

## Pre-Deployment Security Checklist

Before pushing to GitHub or deploying publicly:

1. **Rotate your Cloudinary API Secret** (important if a previous commit contained a fallback secret in `server/index.js`):
   - Open [Cloudinary Console](https://console.cloudinary.com) → **Settings → API Keys** → regenerate or create a fresh API Key/Secret pair and disable the old key.
   - Update your local `.env` and prepare the new key/secret for Render.
2. **Verify secrets are never tracked by Git**:
   - Confirm `.env` and `.neon` are ignored by `.gitignore`.
   - Confirm `server/data/` legacy JSON files are deleted and not staged.

---

## Step 1: Verify Neon Serverless Postgres

1. Open [Neon Console](https://console.neon.tech) and select your Off-Campus project.
2. Click **Connect** and copy **both** connection strings from your production branch (`main`):
   - **Pooled connection** (hostname includes `-pooler`) → use for `DATABASE_URL`.
   - **Direct connection** (no `-pooler`) → use for `DATABASE_URL_UNPOOLED`.
3. Ensure the schema is applied on your production Neon database (run once locally pointing at production, or via Render Shell after first deploy):
   ```bash
   npm run db:migrate
   ```
4. Verify your Main Admin user exists in the `users` table (if starting from an empty database, run `npm run db:seed:users` with `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` set).

---

## Step 2: Verify Cloudinary Media Storage

1. Open [Cloudinary Console](https://console.cloudinary.com) → **Programmable Media → Dashboard / API Keys**.
2. Copy:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
3. Room uploads are stored under the `unistay_rooms` folder automatically; deleted listings purge their assets automatically via Cloudinary's destroy API.

---

## Step 3: Push Clean Repository to GitHub

Review your local commit(s) first:
```bash
git status
git log -n 3 --stat
```

Push to your GitHub `main` branch:
```bash
git push origin main
```

---

## Step 4: Deploy Live on Render

You can deploy using the included **`render.yaml` Blueprint** (recommended) or by creating a Web Service manually.

### Option A — Deploy via Render Blueprint (`render.yaml`, Recommended)
1. Sign in to [Render Dashboard](https://dashboard.render.com).
2. Click **New +** → **Blueprint**.
3. Connect your GitHub account and select the repository (`Progress-bill/Uni-stay-student-housing`, branch `main`).
4. Render automatically detects `render.yaml`:
   - **Service Name**: `off-campus-portal`
   - **Runtime**: Node
   - **Build Command**: `npm ci --include=dev && npm run build`
   - **Start Command**: `NODE_ENV=production npm start`
   - **Health Check Path**: `/healthz`
5. Fill in the required environment variables when prompted (`sync: false` keys):
   - `DATABASE_URL` *(Neon pooled URL)*
   - `DATABASE_URL_UNPOOLED` *(Neon direct URL)*
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
6. Click **Apply** to start the initial build and live deployment.

### Option B — Manual Web Service Setup
1. In Render Dashboard, click **New +** → **Web Service** and connect your GitHub repository.
2. Configure settings:
   - **Branch**: `main`
   - **Build Command**: `npm ci --include=dev && npm run build`
   - **Start Command**: `NODE_ENV=production npm start`
   - **Health Check Path**: `/healthz`
3. Under **Environment**, add:
   - `DATABASE_URL`
   - `DATABASE_URL_UNPOOLED`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
4. Click **Create Web Service**.

> **Tip (Auto-Deploy)**: With **Auto-Deploy** enabled on `main`, every future `git push origin main` automatically builds `dist/`, restarts Express, verifies `/healthz`, and rolls out zero-downtime updates to both web browsers and installed PWAs.

---

## Step 5: Post-Deployment Verification

Once Render shows **Live** (e.g., `https://off-campus-portal.onrender.com`):

1. **Database & API Health**:
   - Visit `https://<your-render-url>/healthz` → confirm HTTP `200` with `{"status":"ok","ok":true,"database":"neon-postgres",...}`.
2. **Public Pages & Listings**:
   - Visit `https://<your-render-url>/` and `/rooms` → confirm listings load from Neon Postgres and video tours stream from Cloudinary.
3. **Admin Control Center**:
   - Sign in as Main Admin → open **Cloud Storage** tab:
     - Click **Refresh** → confirms live Cloudinary usage stats load cleanly.
     - Click **Check DB Health** → confirms **Neon Postgres • LIVE CONNECTED** updates its timestamp.
4. **PWA Installability**:
   - Open the HTTPS Render URL on Android Chrome, iOS Safari, or Desktop Chrome → verify the **Install App** prompt works (PWA install prompts require HTTPS, which Render provides automatically).
5. **Custom Domain (Optional)**:
   - In Render → Service **Settings → Custom Domains**, add your domain (e.g., `offcampus.yourdomain.com`) and configure the CNAME record at your DNS provider. Render provisions TLS certificates automatically.

---

## Troubleshooting

- **Build fails with Node version warning**: `package.json` declares `"engines": { "node": ">=20.0.0" }`, which Render reads automatically. You can also set `NODE_VERSION=20.18.0` in Render Environment Variables if needed.
- **`/healthz` returns `503`**: Double-check `DATABASE_URL` in Render uses your Neon pooled URL and includes `?sslmode=require` or `?sslmode=verify-full`.
- **Cloudinary uploads fall back to local disk**: Confirm all three `CLOUDINARY_*` env vars are set in Render without trailing spaces and redeploy.
- **Cold start on Render Free plan**: Free Render web services spin down after 15 minutes of inactivity; the first request wakes both Render and Neon Postgres automatically (typically a few seconds). Upgrade to Render Starter for always-on zero-cold-start availability.
