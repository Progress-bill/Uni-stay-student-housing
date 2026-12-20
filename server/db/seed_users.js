import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDirectPool } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function seedAuthorizedUsers() {
  const usersFilePath = path.join(__dirname, '..', 'data', 'users.json');
  let authorizedUsers = [];

  if (fs.existsSync(usersFilePath)) {
    const raw = fs.readFileSync(usersFilePath, 'utf8').replace(/^\uFEFF/, '').trim();
    const parsed = JSON.parse(raw || '[]');
    authorizedUsers = parsed.filter(
      (u) => u && ['admin', 'agent'].includes(u.role) && u.status !== 'removed'
    );
  } else if (process.env.SEED_ADMIN_PHONE && process.env.SEED_ADMIN_PASSWORD) {
    authorizedUsers = [
      {
        id: process.env.SEED_ADMIN_ID || 'admin-main',
        name: process.env.SEED_ADMIN_NAME || 'Main Admin',
        phone: process.env.SEED_ADMIN_PHONE.trim(),
        password: process.env.SEED_ADMIN_PASSWORD,
        role: 'admin',
        area: 'All Campus Zones',
        status: 'active'
      }
    ];
  } else {
    throw new Error(
      'No seed source found. Provide SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD in your environment (or a local server/data/users.json file).'
    );
  }

  const directPool = getDirectPool();
  try {
    for (const u of authorizedUsers) {
      const sessionVersion = Number(u.sessionVersion ?? u.tokenVersion ?? 0) || 0;
      const previousPhones = Array.isArray(u.previousPhones) ? u.previousPhones : [];
      const expiresAt = u.sessionExpiresAt != null ? Number(u.sessionExpiresAt) : null;

      await directPool.query(
        `INSERT INTO users (
           id, name, phone, password, role, area, status,
           suspended_until, suspension_reason, suspended_at, removed_at,
           session_version, session_token, session_expires_at,
           last_login_at, credentials_updated_at, previous_phones, created_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11,
           $12, $13, $14,
           $15, $16, $17::jsonb, COALESCE($18::timestamptz, NOW())
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           phone = EXCLUDED.phone,
           password = EXCLUDED.password,
           role = EXCLUDED.role,
           area = EXCLUDED.area,
           status = EXCLUDED.status,
           suspended_until = EXCLUDED.suspended_until,
           suspension_reason = EXCLUDED.suspension_reason,
           suspended_at = EXCLUDED.suspended_at,
           removed_at = EXCLUDED.removed_at,
           session_version = EXCLUDED.session_version,
           session_token = EXCLUDED.session_token,
           session_expires_at = EXCLUDED.session_expires_at,
           last_login_at = EXCLUDED.last_login_at,
           credentials_updated_at = EXCLUDED.credentials_updated_at,
           previous_phones = EXCLUDED.previous_phones`,
        [
          u.id,
          u.name || (u.role === 'admin' ? 'Main Admin' : 'House Agent'),
          String(u.phone || '').trim(),
          u.password || '',
          u.role,
          u.area || '',
          u.status || 'active',
          u.suspendedUntil || null,
          u.suspensionReason || null,
          u.suspendedAt || null,
          u.removedAt || null,
          sessionVersion,
          u.sessionToken || null,
          expiresAt,
          u.lastLoginAt || null,
          u.credentialsUpdatedAt || null,
          JSON.stringify(previousPhones),
          u.createdAt || null
        ]
      );
    }

    const summary = await directPool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM users) AS users_count,
         (SELECT COUNT(*)::int FROM listings) AS listings_count,
         (SELECT COUNT(*)::int FROM listing_media) AS listing_media_count,
         (SELECT COUNT(*)::int FROM agent_applications) AS agent_applications_count,
         (SELECT COUNT(*)::int FROM delete_requests) AS delete_requests_count,
         (SELECT COUNT(*)::int FROM credential_alerts) AS credential_alerts_count`
    );
    const importedMeta = await directPool.query(
      `SELECT id, name, role, status, session_version, suspended_until
       FROM users
       ORDER BY role ASC, created_at ASC`
    );

    console.log(`[Neon Seed] Imported ${authorizedUsers.length} authorized admin/agent accounts.`);
    console.log('[Neon Seed] Authorized users summary:', importedMeta.rows);
    console.log('[Neon Seed] Table row counts:', summary.rows[0]);
  } finally {
    await directPool.end();
  }
}

seedAuthorizedUsers().catch((err) => {
  console.error('[Neon Seed] Seed failed:', err.message);
  process.exit(1);
});
