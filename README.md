# Monthly Report Rescue — Simulation Portal

Self-contained deliverables for the EXL-FUND-SIM-01 simulation suite.

## Files

- **`portal-shell.html`** — the deployable artifact. A single self-contained HTML file with the
  dual login (learner name+email / trainer access code), live cross-device sync via shared
  storage, trainer dashboard, and the full Monthly Report Rescue simulation embedded inside it.
  This is the one file to publish — everything else lives inside it.
- **`monthly-report-rescue.html`** — standalone copy of the simulation engine on its own (same
  build that's embedded in `portal-shell.html`), useful for testing or embedding elsewhere.
- **`Monthly-Report-Rescue-Trainer-Guide.docx`** — trainer facilitation guide: what the
  simulation is, why it's built this way, a step-by-step run guide, and a full breakdown of all
  six beats plus the Boss Beat.

## Simulation overview

Six scored mini-games ("beats") plus one live pressure event ("Boss Beat"), played in a fixed
order, each solved by tap-to-place (no typing, no drag-and-drop). Immediate correct/incorrect
feedback after every beat, full breakdown at the end. See the trainer guide for details.

Default trainer access code: `2468` (soft gate only — not secure authentication; see the trainer
guide's Notes & Troubleshooting section).
