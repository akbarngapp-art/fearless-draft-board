# Best AI-Powered Workflow Story — Fearless Draft Board

*Bonus prize case study for the Cloud9 × JetBrains "Sky's the Limit"
Hackathon 2026. Everything below describes the workflow that actually
produced this project.*

## The setup

Fearless Draft Board was built by a solo entrant working with an AI coding
agent (Anthropic's Claude, Muse Spark) as a pair programmer, inside a
tight loop: **specify the rule → generate the code → prove it with an
executable check → only then build UI on top of it.**

## How AI accelerated the build

1. **Rules before screens.** The hardest part of a Fearless Draft tool is
   not the UI — it is the format semantics: the exact professional 20-step
   pick/ban order, and the rule that champions *picked* in a completed game
   lock for the rest of the series while champions only *banned* stay
   available. The agent first modelled this as a pure, dependency-free
   state machine (`draft-engine.js`) that runs identically in the browser
   and in Node.

2. **Verification instead of trust.** Every rule the agent implemented is
   covered by a headless check in `test/engine.test.js` — step order, turn
   ownership, illegal-selection rejection with reasons, Fearless locking
   across games, side swaps, undo, series statistics. The UI was only
   wired up after those checks passed, and they were re-run after every
   change. Generated code was never shipped on the agent's say-so.

3. **Real data, resilient delivery.** The champion pool (173 champions,
   patch 16.23.1) loads live from Riot's public Data Dragon CDN. The agent
   added a bundled snapshot of the same data as an offline fallback, so the
   board still works on venue networks — a failure mode a human pass
   might have missed until demo day.

4. **Scouting from real questions.** The scouting panel (Fearless-locked
   list, most-contested table, available power picks, per-game history
   with macro notes) was iterated conversationally: each panel answers
   one question a coach asks between games, and all of it reads from the
   same state machine, so no statistic is ever re-typed or stale.

## JetBrains in the workflow

WebStorm 2025.2.4 is the project IDE for this codebase, activated with
the entrant's All Products Pack license via the offline activation code
from the entrant's JetBrains account (licensed to the entrant, active
through February 6, 2027). Concretely, WebStorm contributed:

- **Project setup.** The project was opened and indexed in WebStorm, and
  the resulting `.idea/` configuration (module file, VCS mapping, and
  the Project Default inspection profile) is committed in this repo.
- **Formatting pass.** WebStorm's own formatter was run over the whole
  codebase — `app.js`, `draft-engine.js`, `styles.css`, `index.html`,
  `test/engine.test.js`, and the bundled Data Dragon fallback JSON —
  using the project's 2-space code style. The headless rule checks were
  re-run after formatting and still pass (`node test/engine.test.js`:
  all checks passed), so the pass changed presentation, not behaviour.
- **Inspections.** A full WebStorm inspection run (Project Default
  profile) reported 338 findings in 9 categories — mostly
  spell-checking notes in prose and comments (204) and `var` →
  `let`/`const` modernisation suggestions (68), plus unused CSS
  symbols (21) and unresolved references (21, chiefly browser and Data
  Dragon globals the static analyser cannot see). No inspection found a
  defect in the verified draft rules; the executable checks remain the
  verification of record, and the inspection list is the clean-up
  backlog for the "What's next" work.

## What I would tell other entrants

Treat the AI agent like a fast junior engineer with perfect memory and
no judgement of its own: give it rules it can be tested against, make it
prove every claim with a runnable check, and keep one source of truth
(the state machine) that both the UI and the tests read. That discipline
— not raw generation speed — is what turned an afternoon of prompting
into a draft-room tool a coaching staff could actually run a series on.
