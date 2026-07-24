const express = require('express');
const path = require('path');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ============================================================
   Minimal shared key-value store.
   Mirrors the shape of window.storage's shared scope so the
   client-side app.js needed almost no changes to run here
   instead of inside a Claude published artifact.
   NOTE: in-memory — resets on server restart. Swap for Redis/a
   DB if this needs to survive redeploys.
   ============================================================ */
const store = new Map();

app.get('/api/shared/:key', (req, res) => {
  const key = req.params.key;
  if (!store.has(key)) return res.status(404).json({ error: 'not found' });
  res.json({ key, value: store.get(key) });
});

app.put('/api/shared/:key', (req, res) => {
  const key = req.params.key;
  const value = req.body && req.body.value;
  if (typeof value !== 'string') return res.status(400).json({ error: 'value must be a string' });
  store.set(key, value);
  res.json({ key, value });
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Monthly Report Rescue portal running on port ' + PORT);
});
