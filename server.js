const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ============================================================
   PERSISTENCE LAYER
   Two implementations behind the same tiny interface:
   getValue(key) -> Promise<string|null>
   setValue(key, value) -> Promise<void>

   - Postgres (used automatically when DATABASE_URL is set, e.g.
     Railway's Postgres plugin injects this on attach)
   - In-memory Map (fallback for local dev with no DB attached,
     or if the DB connection fails at startup)

   The shared_store table mirrors the app's existing key/value
   contract exactly, so no frontend changes were needed. On top
   of that, whenever the learners blob is written, its contents
   are also upserted into a proper learner_scores table with a
   real integer score column — queryable directly with SQL,
   rather than locked inside an opaque JSON blob.
   ============================================================ */

let usingPostgres = false;
let pool = null;
let memoryStore = new Map();

async function initPersistence() {
  if (!process.env.DATABASE_URL) {
    console.log('No DATABASE_URL set — using in-memory storage (data will not survive a restart).');
    return;
  }
  try {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false }
    });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS shared_store (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS learner_scores (
        email TEXT PRIMARY KEY,
        name TEXT,
        login_time BIGINT,
        last_seen BIGINT,
        progress_status TEXT,
        score INTEGER,
        completion_status TEXT,
        responses JSONB,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    usingPostgres = true;
    console.log('Connected to Postgres — scores and session state will persist across restarts.');
  } catch (err) {
    console.error('Postgres connection failed, falling back to in-memory storage:', err.message);
    pool = null;
    usingPostgres = false;
  }
}

async function getValue(key) {
  if (usingPostgres) {
    const result = await pool.query('SELECT value FROM shared_store WHERE key = $1', [key]);
    return result.rows.length ? result.rows[0].value : null;
  }
  return memoryStore.has(key) ? memoryStore.get(key) : null;
}

async function setValue(key, value) {
  if (usingPostgres) {
    await pool.query(
      `INSERT INTO shared_store (key, value, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, value]
    );
    if (key === 'lp-portal-learners') {
      await syncLearnerScores(value);
    }
    return;
  }
  memoryStore.set(key, value);
}

async function syncLearnerScores(learnersJson) {
  let learners;
  try {
    learners = JSON.parse(learnersJson);
  } catch (e) {
    return; // malformed payload — skip the scores-table sync, the raw blob write above already succeeded
  }
  const emails = Object.keys(learners);
  for (const email of emails) {
    const l = learners[email];
    try {
      await pool.query(
        `INSERT INTO learner_scores
           (email, name, login_time, last_seen, progress_status, score, completion_status, responses, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
         ON CONFLICT (email) DO UPDATE SET
           name = EXCLUDED.name,
           login_time = EXCLUDED.login_time,
           last_seen = EXCLUDED.last_seen,
           progress_status = EXCLUDED.progress_status,
           score = EXCLUDED.score,
           completion_status = EXCLUDED.completion_status,
           responses = EXCLUDED.responses,
           updated_at = now()`,
        [
          email,
          l.name || null,
          l.loginTime || null,
          l.lastSeen || null,
          l.progressStatus || null,
          typeof l.score === 'number' ? Math.round(l.score) : null,
          l.completionStatus || null,
          l.responses ? JSON.stringify(l.responses) : null
        ]
      );
    } catch (e) {
      console.error('Failed to sync score row for', email, e.message);
    }
  }
}

/* ============================================================
   ROUTES
   ============================================================ */
app.get('/api/shared/:key', async (req, res) => {
  try {
    const value = await getValue(req.params.key);
    if (value === null) return res.status(404).json({ error: 'not found' });
    res.json({ key: req.params.key, value });
  } catch (err) {
    console.error('GET /api/shared error:', err.message);
    res.status(500).json({ error: 'storage read failed' });
  }
});

app.put('/api/shared/:key', async (req, res) => {
  const value = req.body && req.body.value;
  if (typeof value !== 'string') return res.status(400).json({ error: 'value must be a string' });
  try {
    await setValue(req.params.key, value);
    res.json({ key: req.params.key, value });
  } catch (err) {
    console.error('PUT /api/shared error:', err.message);
    res.status(500).json({ error: 'storage write failed' });
  }
});

// Read-only endpoint for the queryable scores table — handy for exporting
// or checking results directly, independent of the app's own dashboard.
app.get('/api/scores', async (req, res) => {
  if (!usingPostgres) {
    return res.status(501).json({ error: 'No database attached — scores are only queryable when Postgres is connected.' });
  }
  try {
    const result = await pool.query(
      'SELECT email, name, progress_status, score, completion_status, updated_at FROM learner_scores ORDER BY score DESC NULLS LAST'
    );
    res.json({ scores: result.rows });
  } catch (err) {
    console.error('GET /api/scores error:', err.message);
    res.status(500).json({ error: 'query failed' });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true, database: usingPostgres ? 'postgres' : 'in-memory' }));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
initPersistence().then(() => {
  app.listen(PORT, () => {
    console.log('Monthly Report Rescue portal running on port ' + PORT + ' (storage: ' + (usingPostgres ? 'postgres' : 'in-memory') + ')');
  });
});
