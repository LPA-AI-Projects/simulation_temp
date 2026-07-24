# Monthly Report Rescue — Simulation Portal

Two ways to run this portal. Pick one — they're independent, not layers on top of each other.

## Option A: Deploy on Railway (this repo root)

`server.js`, `package.json`, and `public/` at the repo root are a self-contained Node/Express
app: dual login (learner name+email / trainer access code), a real HTTP-backed shared store for
live cross-device sync, a trainer dashboard, and the full Monthly Report Rescue simulation
embedded inside the page. Railway (or any Node host) auto-detects this via `package.json` — no
config needed beyond pointing the service at this repo.

```
npm install
npm start
```

The in-memory store resets on server restart — fine for live sessions, but swap it for
Redis/a DB if you need session history to survive redeploys.

## Option B: Publish as a Claude artifact

`reference/portal-shell-claude-artifact.html` is the same portal, but with its storage layer
swapped for Claude's `window.storage` (shared artifact storage) instead of a server — it only
works when opened as a published Claude artifact, not on a plain web host. Open it in Claude,
click Publish, share the link. No deployment needed.

**Don't deploy this file to Railway** — `window.storage` doesn't exist outside Claude's runtime,
so login/sync/the dashboard would silently break.

## Also in `reference/`

- **`monthly-report-rescue.html`** — the simulation engine standalone, same build that's embedded
  in both portal versions above.
- **`Monthly-Report-Rescue-Trainer-Guide.docx`** — trainer facilitation guide: what the simulation
  is, why it's built this way, a step-by-step run guide, and a full breakdown of all six beats
  plus the Boss Beat.

## Simulation overview

Six scored mini-games ("beats") plus one live pressure event ("Boss Beat"), played in a fixed
order, each solved by tap-to-place (no typing, no drag-and-drop). Immediate correct/incorrect
feedback after every beat, full breakdown at the end. See the trainer guide for details.

Default trainer access code: `2468` (soft gate only — not secure authentication; see the trainer
guide's Notes & Troubleshooting section).
