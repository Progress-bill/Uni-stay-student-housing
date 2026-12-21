# Off-Campus — Student Housing & PG Video Tours Portal

**Off-Campus** is a full-stack, installable Progressive Web App (PWA) for discovering verified off-campus student PG rooms with 3-part room video walkthroughs, transparent monthly rent & electricity unit pricing, and direct WhatsApp connection to verified campus agents.

Built on a production cloud architecture: **React 18 + Vite + Tailwind CSS v4** frontend, **Node.js + Express** backend, **Neon Serverless Postgres** as the persistent relational source of truth, **Cloudinary** for optimized video/image media hosting, and **Render** for live web deployment.

---

## Key Features

- **3-Part Verified Video Walkthroughs**: Every room supports structured walkthrough videos (*Sleeping Room*, *Kitchen*, *Washing Room*) delivered via Cloudinary with automatic audio stripping (`ac_none`) and adaptive compression (`q_auto`).
- **Student-First Discovery & Filtering**:
  - Dedicated Homepage (`/`) with live video hero, recently viewed rooms, and curated carousels.
  - Room Explorer (`/rooms`) grouped into swipeable price-tier carousels with search, exact rent range queries, and student amenity filters (*No Landlord*, *Power Backup*, *AC Room*, *Water Geyser*).
  - Transparent pricing displaying exact monthly rent and per-unit electricity rate (`₹/unit`) upfront.
- **Role-Based Portal (Public, House Agents, Main Admin)**:
  - **Public Students**: Browse available verified rooms only, watch 3-part tours, and connect with campus agents directly via WhatsApp.
  - **House Agents**: Authenticated workspace with interactive Leaflet GPS map views (`Rooms`, `Split Map`, `Map View`), room tour uploads, status toggles, and deletion request workflow.
  - **Main Admin Control Center**: Approve/reject agent join requests, manage or suspend agents, review credential change alerts, approve permanent deletions (atomic Cloudinary + Neon Postgres cascade), monitor live Cloudinary usage metrics, and run read-only Neon Postgres health diagnostics.
- **Installable Cross-Platform PWA**: Web App Manifest, adaptive icons, unified launch splash screen, iOS/Android/Desktop install prompts, and a single-version self-cleaning Service Worker so every installed app always runs the latest live release.

---

## Architecture Overview

| Layer | Technology | Responsibility |
| --- | --- | --- |
| **Frontend & PWA** | React 18, Vite 5, Tailwind CSS v4, Leaflet | Responsive UI, Light/Dark theme, PWA shell |
| **API & Static Host** | Node.js (≥20), Express 4 | REST API, auth/sessions, Multer uploads, serves `dist/` in production |
| **Database** | Neon Serverless Postgres (`pg`) | Single persistent source of truth for users, listings, media refs, requests & alerts |
| **Media Storage** | Cloudinary | Video walkthroughs & cover photos (with strict cascade deletion) |
| **Hosting / CD** | Render (`render.yaml`) | Auto-deploys from GitHub `main`, monitors `GET /healthz` |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full technical blueprint and database schema, and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the live Render + Neon + Cloudinary deployment guide.

---

## Local Development

### Prerequisites
- **Node.js** `>= 20.0.0`
- A **Neon Postgres** database ([neon.tech](https://neon.tech))
- A **Cloudinary** account ([cloudinary.com](https://cloudinary.com))

### 1. Install Dependencies
```bash
npm ci
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Neon Postgres and Cloudinary credentials:
```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Express server port (default `5000`; set automatically on Render) |
| `NODE_ENV` | No | `development` locally, `production` on Render |
| `DATABASE_URL` | **Yes** | Neon Postgres **pooled** (`-pooler`) connection string for runtime queries |
| `DATABASE_URL_UNPOOLED` | **Yes** | Neon Postgres **direct** connection string for schema migrations |
| `CLOUDINARY_CLOUD_NAME` | **Yes** | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | **Yes** | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | **Yes** | Cloudinary API secret |
| `ADMIN_SESSION_TTL_MS` | No | Admin session TTL in ms (default `1800000` = 30 min) |
| `AGENT_SESSION_TTL_MS` | No | Agent session TTL in ms (default `86400000` = 24 hr) |

### 3. Apply Database Schema
```bash
npm run db:migrate
```

*(Optional — only for a brand-new empty database)* Seed an initial Main Admin account by setting `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` in `.env`, then running:
```bash
npm run db:seed:users
```

### 4. Start Development Servers
```bash
npm run dev
```
- **Frontend (Vite)**: `http://localhost:5173`
- **Backend API (Express)**: `http://localhost:5000`
- **Health Check**: `http://localhost:5000/healthz`

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Run Express API (`:5000`) and Vite dev server (`:5173`) concurrently |
| `npm run build` | Build production frontend bundle into `dist/` |
| `npm start` | Start Express production server (serves API + `dist/` bundle) |
| `npm run db:migrate` | Apply `server/db/schema.sql` to Neon Postgres via direct connection |
| `npm run db:seed:users` | One-time idempotent admin seed into Neon Postgres |
| `npm run preview` | Preview built Vite bundle locally |

---

## Project Structure

```text
.
├── docs/
│   ├── ARCHITECTURE.md           # System design, DB schema & PWA caching strategy
│   └── DEPLOYMENT.md             # Live Render + Neon + Cloudinary + GitHub guide
├── public/
│   ├── icons/                    # PWA icons (192, 512, maskable, Apple touch)
│   ├── manifest.webmanifest      # Standalone PWA manifest
│   ├── sw.js                     # Single-version self-cleaning Service Worker
│   ├── off-campus-logo.png       # Brand mark
│   ├── hero-student-room.jpg     # Hero fallback poster
│   └── background.mp4            # Ambient homepage hero video
├── server/
│   ├── db/
│   │   ├── pool.js               # Pooled + direct Neon Postgres clients & transaction helper
│   │   ├── queries.js            # Normalized SQL queries and row mappers
│   │   ├── schema.sql            # Relational schema (6 tables + indexes)
│   │   ├── migrate.js            # Idempotent DDL migration runner
│   │   └── seed_users.js         # Initial admin account seeder
│   └── index.js                  # Express API, Cloudinary media handler & static SPA server
├── src/
│   ├── components/               # UI components & lazy-loaded portal modals
│   ├── constants/                # Price tiers & portal z-index layers
│   ├── context/                  # Centralized AuthContext & session countdown
│   ├── hooks/                    # Cross-platform PWA install hook
│   ├── utils/                    # Cache invalidation & recently viewed rooms
│   ├── App.jsx                   # Routing, filtering, role visibility & views
│   ├── index.css                 # Tailwind CSS v4 tokens & theme styles
│   └── main.jsx                  # Entry point & Service Worker registration
├── .env.example                  # Environment variable template
├── .gitignore                    # Excludes secrets, builds, local uploads & decks
├── index.html                    # PWA meta tags & animated launch splash screen
├── neon.ts                       # Neon project branch configuration
├── package.json                  # Dependencies, scripts & Node engine requirement
├── render.yaml                   # Render Infrastructure-as-Code Web Service blueprint
└── vite.config.js                # Vite build, manual chunks & dev API proxy
```

---

## Live Deployment

This repository includes a ready-to-use [`render.yaml`](render.yaml) Blueprint for **Render** (`buildCommand: npm ci --include=dev && npm run build`, `startCommand: NODE_ENV=production npm start`, `healthCheckPath: /healthz`).

Follow the complete step-by-step guide in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) to connect GitHub, Neon Postgres, Cloudinary, and Render.
