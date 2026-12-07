# Fearless Draft Board

**A Fearless Draft organizer and macro scouting board for professional League of Legends coaching staffs.**

Built for **Category 2 (LoL): Macro Scouting & Draft Management System** of the
Cloud9 × JetBrains "Sky's the Limit" Hackathon 2026.

## The problem

Fearless Draft — where every champion picked in a series is banned for the rest
of that series — has become the standard format in top-tier League of Legends.
It is also a bookkeeping nightmare: coaching staffs track champion pools,
per-game compositions and pick/ban tendencies in spreadsheets that go stale
the moment a game ends, while the next draft starts minutes later. One
overlooked Fearless lock can invalidate a prepared draft on stage.

## What it does

- **Full pro draft simulator** — the exact 20-step pick/ban order
  (6 bans → 6 picks → 4 bans → 4 picks), for BO1, BO3 and BO5 series, with a
  per-step draft timer.
- **Fearless rules enforced automatically** — champions picked in a completed
  game are locked out of the pool for the rest of the series and badged with
  the game they were picked in. Illegal selections are rejected with a plain
  explanation, so a prepared draft can never silently break the rules.
- **Live champion pool** — all champions with icons, roles and titles, loaded
  from Riot's public Data Dragon CDN (with a bundled snapshot as an offline
  fallback), searchable and filterable by role.
- **Scouting panel** — series score, the Fearless-locked list, a most-contested
  table (picks / bans / total presence), "available power picks" that are still
  draftable, and a per-game history with compositions, winners and coach notes.
- **Series workflow** — record game winners and macro notes, optionally swap
  sides for the next game, undo any step, autosave to the browser, and
  export/import the whole series as JSON for hand-off between analysts.

## Run it

No build step and no dependencies — it is plain HTML/CSS/JavaScript.

```bash
# any static server works, e.g.:
python3 -m http.server 8931
# then open http://localhost:8931
```

Or just open the hosted demo linked from the Devpost submission.

## Project layout

| File | Purpose |
| --- | --- |
| `index.html` | Page structure: draft board, champion pool, scouting panel |
| `styles.css` | Dark broadcast-style theme |
| `app.js` | UI controller: Data Dragon loading, rendering, timer, persistence |
| `draft-engine.js` | Pure draft state machine (order, Fearless locks, stats) — runs in the browser and in Node |
| `data/champions-fallback.json` | Bundled Data Dragon snapshot for offline use |
| `test/engine.test.js` | Headless checks of the draft rules (`node test/engine.test.js`) |

## How it was built (JetBrains toolchain)

- **WebStorm** was the project IDE: project configuration (committed under
  `.idea/`), code formatting and headless code inspections were run over the
  whole codebase before every milestone.
- The draft engine was deliberately split into a pure module so the Fearless
  rules could be verified headlessly with Node before any UI work started.
- **AI assistance**: the codebase was designed and implemented with an AI
  coding agent (Anthropic's Muse) working alongside the author; every rule
  in the engine is covered by executable checks. See `AI_SHOWCASE.md` for the
  full workflow story.

## Data & attribution

Champion data and icons come from Riot Games' public Data Dragon CDN
(`ddragon.leagueoflegends.com`). GRID official esports data is optional in
Category 2; this tool is designed so a GRID series feed can be attached to the
same draft state machine without changing the UI.

This is a fan-made coaching tool. It is not affiliated with, endorsed by, or
sponsored by Riot Games, Cloud9 or GRID. League of Legends and all champion
names/artwork are trademarks of Riot Games, Inc.

## License

MIT — see `LICENSE`.
