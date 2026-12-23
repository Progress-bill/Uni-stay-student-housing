# Off-Campus System Architecture

## 1. High-Level Topology

```mermaid
flowchart LR
    Client["Student / Agent / Admin Browser & Installed PWA"]
    Render["Render Web Service (Node.js + Express)"]
    Neon["Neon Serverless Postgres (Pooled + Direct)"]
    Cloudinary["Cloudinary CDN & Media Storage"]

    Client -- "HTTPS (SPA + /api/* + /healthz)" --> Render
    Client -- "Optimized Video & Image Streaming" --> Cloudinary
    Render -- "SQL Queries (PgBouncer Pooled)" --> Neon
    Render -- "Media Upload / Strict Purge / Usage API" --> Cloudinary
```

- **Single Deployable Service**: In production (`NODE_ENV=production`), `server/index.js` serves the built Vite React SPA from `dist/` alongside `/api/*` and `/healthz`. There is no separate frontend host or cross-origin CORS overhead.
- **Persistent Source of Truth**: **Neon Postgres** stores all relational data (users, sessions, room listings, media references, agent applications, deletion requests, and credential alerts). Legacy JSON file backups and GitHub/Cloudinary database syncing are permanently disabled (`HTTP 410 LEGACY_SYNC_DISABLED`).
- **Media Tier**: **Cloudinary** strictly handles room cover photos and 3-part walkthrough videos (`sleeping`, `kitchen`, `washing`), with stored `public_id` values in `listing_media` for deterministic deletion.

---

## 2. Database Schema (`server/db/schema.sql`)

| Table | Purpose |
| --- | --- |
| `users` | Admin & House Agent accounts, per-account session tokens, expiry timestamps, suspension state, and phone change history |
| `listings` | Room details, monthly rent, electricity rate (`₹/unit`), amenities, GPS coordinates, landlord contact (admin-only), and live availability status |
| `listing_media` | Normalized media rows (`video` / `image`, `section`: `sleeping` \| `kitchen` \| `washing` \| `cover`) with Cloudinary `url` and `public_id` (`ON DELETE CASCADE`) |
| `agent_applications` | Pending/approved/rejected House Agent join requests |
| `delete_requests` | Agent-submitted deletion requests requiring Main Admin approval |
| `credential_alerts` | Flags raised when an agent changes their phone number or password so Main Admin can audit/clean previous records |
| `support_tickets` | Student & parent disputes, monthly agency checkup requests, FRRO/Form C help, and repeat-dispute landlord tracking surfaced in the Main Admin Control Center |

### Connection Pooling (`server/db/pool.js`)
- **Runtime traffic (`DATABASE_URL`)**: Uses Neon's PgBouncer `-pooler` endpoint with SSL verification (`sslmode=verify-full`), `max: 10`, and safe client socket error listeners (`withTransaction`) so transient drops never crash the Express process.
- **Schema migrations (`DATABASE_URL_UNPOOLED`)**: `npm run db:migrate` uses the direct unpooled Neon connection for reliable DDL execution.

---

## 3. Strict Cascade Deletion (Zero Ghost Listings)

When the Main Admin or owning agent deletes a listing (`DELETE /api/listings/:id`), or when the Main Admin approves a deletion request:
1. All associated Cloudinary `public_id`s (from `listing_media` + URL fallback parsing) are deleted via the Cloudinary Admin API.
2. If Cloudinary returns a non-404 error (auth/5xx/network), the transaction aborts so no orphaned media is left behind.
3. Once Cloudinary media is purged, the `listings` row (and cascading `listing_media` rows) is deleted inside a Neon Postgres transaction.
4. The frontend immediately invalidates any listing state/caches and removes the room from local recently-viewed history.

---

## 4. Role-Based Visibility & Security

- **Public / Guest**: Only sees rooms with `status = 'available'` and `is_booked = FALSE`; landlord contacts and GPS map view modes are hidden.
- **House Agent**: Sees all listings, can upload 3-part room tours, edit/update status on rooms, and submit deletion requests.
- **Main Admin**: Full control center with live session countdown, agent approval/suspension/removal, deletion approval, read-only Cloudinary quota monitoring (`GET /api/admin/cloudinary/usage`), and read-only Neon Postgres health check (`GET /healthz` executing `SELECT 1 AS ok`).

---

## 5. Single-Version PWA Caching Policy

- `public/sw.js` claims clients immediately and purges stale CacheStorage entries on activation.
- `/api/*` and `/healthz` always bypass cache (`cache: 'no-store'`).
- In production, Express serves `index.html`, `sw.js`, and `manifest.webmanifest` with `Cache-Control: no-cache, no-store, must-revalidate`, while hashed Vite assets under `/assets/` are served with `public, max-age=31536000, immutable`.
