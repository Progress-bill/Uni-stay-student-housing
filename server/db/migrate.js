import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDirectPool } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const directPool = getDirectPool();

  try {
    await directPool.query(sql);
    const tablesRes = await directPool.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`
    );
    console.log('[Neon Migrate] Schema applied successfully. Public tables:');
    console.log(tablesRes.rows.map(r => ` - ${r.table_name}`).join('\n'));
  } finally {
    await directPool.end();
  }
}

migrate().catch((err) => {
  console.error('[Neon Migrate] Migration failed:', err.message);
  process.exit(1);
});
