const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is required. Add a PostgreSQL database and set DATABASE_URL.');
  process.exit(1);
}
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '16kb' }));
app.use('/api/', rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS leaderboard (
    player_id UUID PRIMARY KEY,
    nickname VARCHAR(14) NOT NULL,
    trophies INTEGER NOT NULL DEFAULT 0 CHECK (trophies >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS leaderboard_trophies_idx ON leaderboard (trophies DESC, updated_at ASC)');
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/leaderboard', async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const result = await pool.query(
      'SELECT nickname AS nick, trophies FROM leaderboard ORDER BY trophies DESC, updated_at ASC LIMIT $1',
      [limit]
    );
    res.set('Cache-Control', 'no-store');
    res.json({ rows: result.rows });
  } catch (err) {
    console.error('leaderboard read failed:', err.message);
    res.status(503).json({ error: 'leaderboard_unavailable' });
  }
});
app.post('/api/leaderboard', async (req, res) => {
  const playerId = String(req.body?.playerId || '');
  const nickname = String(req.body?.nick || 'Игрок').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 14) || 'Игрок';
  const trophies = Number(req.body?.trophies);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(playerId) ||
      !Number.isSafeInteger(trophies) || trophies < 0 || trophies > 10000000) {
    return res.status(400).json({ error: 'invalid_score' });
  }
  try {
    await pool.query(
      `INSERT INTO leaderboard (player_id, nickname, trophies)
       VALUES ($1, $2, $3)
       ON CONFLICT (player_id) DO UPDATE SET
         nickname = EXCLUDED.nickname,
         trophies = GREATEST(leaderboard.trophies, EXCLUDED.trophies),
         updated_at = NOW()`,
      [playerId, nickname, trophies]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('leaderboard write failed:', err.message);
    res.status(503).json({ error: 'leaderboard_unavailable' });
  }
});

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

initDb().then(() => {
  app.listen(PORT, '0.0.0.0', () => console.log(`Pig King Escape server listening on ${PORT}`));
}).catch(err => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});
