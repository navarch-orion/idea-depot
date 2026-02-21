import express from 'express';
import Database from 'better-sqlite3';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Config ────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 7778;

// ALLOWED_IPS: comma-separated list of IPs or CIDR-like prefixes.
// Supports exact match and wildcard prefix (e.g. "100.*" matches 100.x.x.x).
// Default: allow localhost + Tailscale range (100.*).
const ALLOWED_IPS_RAW = process.env.ALLOWED_IPS || '127.0.0.1,::1,100.*';
const ALLOWED_PATTERNS = ALLOWED_IPS_RAW.split(',').map(s => s.trim()).filter(Boolean);

function isAllowed(ip) {
  // Normalize IPv6 loopback
  const normalized = ip === '::ffff:127.0.0.1' ? '127.0.0.1' : ip;
  return ALLOWED_PATTERNS.some(pattern => {
    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -1); // e.g. "100."
      return normalized.startsWith(prefix);
    }
    return normalized === pattern;
  });
}

// ─── Database ───────────────────────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'db', 'ideas.db'));
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS ideas (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT DEFAULT '',
    url        TEXT DEFAULT '',
    content    TEXT DEFAULT '',
    summary    TEXT DEFAULT '',
    tags       TEXT DEFAULT '[]',
    agent_take TEXT DEFAULT '',
    status     TEXT DEFAULT 'new',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

// ─── App ────────────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// IP allowlist middleware
app.use((req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || '';
  if (!isAllowed(ip)) {
    console.warn(`[idea-depot] Blocked request from ${ip}`);
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});

// Static dashboard
app.use(express.static(path.join(__dirname, 'public')));

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET /ideas — list all ideas, optional ?status= filter
app.get('/ideas', (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM ideas';
  const params = [];
  if (status) {
    sql += ' WHERE status = ?';
    params.push(status);
  }
  sql += ' ORDER BY created_at DESC';
  const rows = db.prepare(sql).all(...params);
  // Parse tags JSON for each row
  res.json(rows.map(r => ({ ...r, tags: safeParseJSON(r.tags, []) })));
});

// GET /ideas/add?url=... — iOS Shortcut-friendly capture endpoint
app.get('/ideas/add', (req, res) => {
  const { url, title } = req.query;
  if (!url) return res.status(400).json({ error: 'url parameter required' });
  const label = title || url;
  const result = db.prepare(
    'INSERT INTO ideas (title, url) VALUES (?, ?)'
  ).run(label, url);
  console.log(`[idea-depot] Captured: ${url}`);
  res.json({ ok: true, id: result.lastInsertRowid, url });
});

// POST /ideas — JSON body { url?, title?, content? }
app.post('/ideas', (req, res) => {
  const { url = '', content = '', title } = req.body;
  if (!url && !content) {
    return res.status(400).json({ error: 'url or content required' });
  }
  const label = title || url || 'Untitled idea';
  const result = db.prepare(
    'INSERT INTO ideas (title, url, content) VALUES (?, ?, ?)'
  ).run(label, url, content);
  const idea = db.prepare('SELECT * FROM ideas WHERE id = ?').get(result.lastInsertRowid);
  console.log(`[idea-depot] Added: ${label}`);
  res.status(201).json({ ...idea, tags: safeParseJSON(idea.tags, []) });
});

// PUT /ideas/:id — update any fields (used by cron after processing)
app.put('/ideas/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM ideas WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const allowed = ['title', 'url', 'content', 'summary', 'tags', 'agent_take', 'status'];
  const updates = [];
  const params = [];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(field === 'tags' ? JSON.stringify(req.body[field]) : req.body[field]);
    }
  }

  if (updates.length === 0) {
    return res.json({ ...existing, tags: safeParseJSON(existing.tags, []) });
  }

  updates.push("updated_at = datetime('now')");
  params.push(id);
  db.prepare(`UPDATE ideas SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  const updated = db.prepare('SELECT * FROM ideas WHERE id = ?').get(id);
  res.json({ ...updated, tags: safeParseJSON(updated.tags, []) });
});

// DELETE /ideas/:id
app.delete('/ideas/:id', (req, res) => {
  db.prepare('DELETE FROM ideas WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ─── Helpers ────────────────────────────────────────────────────────────────
function safeParseJSON(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

// ─── Start ──────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[idea-depot] Server running on http://localhost:${PORT}`);
  console.log(`[idea-depot] Allowed IPs: ${ALLOWED_IPS_RAW}`);
  console.log(`[idea-depot] Dashboard: http://localhost:${PORT}/`);
});
