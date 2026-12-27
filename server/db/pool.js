import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const normalizeSslMode = (url) => {
  if (!url || typeof url !== 'string') return url;
  return url.replace(/([?&])sslmode=require(?=&|$)/i, '$1sslmode=verify-full');
};

const connectionString = normalizeSslMode(process.env.DATABASE_URL);
if (!connectionString) {
  console.warn('[Neon DB] DATABASE_URL is not set in environment.');
}

const buildSslConfig = (url) => {
  if (!url) return undefined;
  if (url.includes('localhost') || url.includes('127.0.0.1')) return undefined;
  return { rejectUnauthorized: true };
};

// Pooled PgBouncer connection for Express application query traffic
export const pool = new Pool({
  connectionString,
  ssl: buildSslConfig(connectionString),
  max: 15,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 25000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
});

pool.on('error', (err) => {
  console.warn('[Neon DB] Idle pooled client error:', err.message);
});

// Guard every pooled client against unhandled socket 'error' events (e.g. ECONNRESET)
pool.on('connect', (client) => {
  client.on('error', (err) => {
    console.warn('[Neon DB] Client socket error:', err.message);
  });
});

// Safe transaction helper: attaches an error listener on the checked-out client so
// transient network drops (e.g. ECONNRESET) never crash the Node.js process
export const withTransaction = async (fn) => {
  const client = await pool.connect();
  let clientError = null;
  const onError = (err) => {
    clientError = err;
    console.warn('[Neon DB] Checked-out client connection error:', err.message);
  };
  client.on('error', onError);

  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    if (!clientError) {
      try {
        await client.query('ROLLBACK');
      } catch (rbErr) {
        console.warn('[Neon DB] Rollback skipped after connection error:', rbErr.message);
      }
    }
    throw err;
  } finally {
    client.removeListener('error', onError);
    client.release(clientError || false);
  }
};

// Direct (unpooled) client factory for DDL schema migrations
export const getDirectPool = () => {
  const directUrl = normalizeSslMode(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);
  return new Pool({
    connectionString: directUrl,
    ssl: buildSslConfig(directUrl),
    max: 2,
    connectionTimeoutMillis: 25000,
    keepAlive: true
  });
};
