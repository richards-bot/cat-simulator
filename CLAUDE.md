# CLAUDE.md

## Project Overview

**What:** Whiskers at Home — a first-person 3D cat simulator for desktop and mobile browsers. Explore a flat, jump on furniture, eat snacks, catch mice, befriend or fight the cat who comes through the cat flap.
**Stack:** Plain JavaScript (ES modules, no TypeScript), Three.js, Vite, Vitest, Playwright, ESLint
**Status:** Active development

## Commands

```
npm run dev          # Dev server (Vite)
npm run build        # Production build to dist/
npm run preview      # Serve the production build
npm test             # Unit + integration tests with coverage (Vitest)
npm run lint         # ESLint
npm run e2e          # Browser scenarios, desktop + mobile (Playwright, builds first)
npm run ci           # lint + test + build + e2e
```

There is no typecheck step: the project is plain JavaScript by decision (see docs/DECISIONS.md).

## Structure

```
index.html        # Page, HUD and screen markup
src/
  main.js         # Boot, game loop, app state machine
  game/           # Pure game logic (no DOM / Three.js) — keep it that way
  game/layout/    # The flat as data: rooms, walls, furniture, food
  render/         # Three.js scene, models, effects, camera
  input/          # Keyboard/mouse + multi-touch
  ui/             # HUD, screens, feedback text, storage
  audio/          # Synthesised sound effects
  styles/         # CSS
tests/unit/         # Vitest, pure logic
tests/integration/  # Vitest, whole-game rules through updateGame()
tests/scenarios/    # Playwright scenarios against the production build
docs/             # SPEC.md, DECISIONS.md
docs/templates/   # Task / review / scenario templates
plans/current/    # Active execution briefs
openspec/specs/   # Feature specifications
```

## Project-specific rules

- Game rules live in `src/game/` and must stay free of DOM and Three.js imports so they run under Vitest in Node.
- `updateGame()` returns events; rendering, audio and HUD only react to events. Add a new event rather than reaching into game state from the UI.
- Tunable numbers go in `src/game/config.js`.
- Browser scenarios need Chromium's new headless mode (`channel: 'chromium'`); the old headless shell mishandles pointer lock.

## Naming

- **Files:** kebab-case (`user-service.ts`)
- **Classes/Types:** PascalCase (`UserService`)
- **Functions/Vars:** camelCase (`getUserById`)
- **Constants:** SCREAMING_SNAKE (`MAX_RETRY_COUNT`)
- **Booleans:** is/has/should prefix

## Operating Model

- **OpenSpec** defines what to build (requirements, acceptance criteria, decisions)
- **Beads** tracks how work executes (queue, dependencies, progress)
- **Human checkpoint approvals** gate transitions between major phases

## Beads — MANDATORY (enforced by hooks)

**STOP. Do not write or edit code without an active beads issue.**

### Before ANY code change

1. Run `bd list` to see current issues
2. If no in-progress issue exists:
   - Pick one: `bd ready` (shows unblocked issues)
   - Or create one: `bd create "description" -p <priority> --json`
3. Mark it active: `bd update <id> --status in_progress`

### During work

- **Commit after every meaningful change** — don't batch all changes into one commit at the end
- Commit with issue ID: `git commit -m "type(scope): description (bd-xxx)"`
- Sync periodically: `bd sync`

### When done

1. Close the issue: `bd close <id> --reason "Completed" --json`
2. Sync: `bd sync`
3. Run tests before finishing

### Critical rules

- NEVER use `bd edit` (interactive — agents cannot use it)
- Use `bd update <id> --title/--description/--notes` instead
- Always use `--json` flag when creating/querying for structured output
- Run `bd sync` after making issue changes
- Include issue ID `(bd-xxx)` in commit messages

Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`

## Execution Loop (default)

1. Read active OpenSpec artifact (`openspec/changes/*` preferred, else `openspec/specs/*`)
2. Start/pick a bead and mark `in_progress`
3. For non-trivial work, create or update a brief in `plans/current/` or `docs/templates/task-brief.md`
4. Implement one thin vertical slice with outside-in tests
5. Run verification (`test`, `lint`, `typecheck`, scenarios where available)
6. Run a second-pass review using `docs/templates/review-prompt.md`
7. Checkpoint summary for human approval at phase boundary
8. Commit with `(bd-xxx)`, sync beads, continue or close

## Git

Commit format: `type(scope): description (bd-xxx)`
Branch naming: `feature/*`, `fix/*` from `main`

## Do Not Modify

- `package-lock.json` manually
- `.env` files
- `infrastructure/` without explicit request

## Always

- Follow outside-in test order: acceptance/E2E -> integration -> unit
- Prefer scenario-based verification for critical flows, not just low-level tests
- Run tests before marking work complete
- Update `docs/DECISIONS.md` for architectural changes
- Keep bead notes linked to spec paths (`Spec source: openspec/...`)
- Run `bd sync` before ending a session

## Context Files

- `docs/SPEC.md` - Project specification
- `docs/DECISIONS.md` - Architecture decisions
- `openspec/specs/` - Feature specifications


<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:1105d646 -->
## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

**Architecture in one line:** issues live in a local Dolt DB; sync uses `refs/dolt/data` on your git remote; `.beads/issues.jsonl` is a passive export. See https://github.com/gastownhall/beads/blob/main/docs/core-concepts/sync-concepts.md for details and anti-patterns.

## Agent Context Profiles

The managed Beads block is task-tracking guidance, not permission to override repository, user, or orchestrator instructions.

- **Conservative (default)**: Use `bd` for task tracking. Do not run git commits, git pushes, or Dolt remote sync unless explicitly asked. At handoff, report changed files, validation, and suggested next commands.
- **Minimal**: Keep tool instruction files as pointers to `bd prime`; use the same conservative git policy unless active instructions say otherwise.
- **Team-maintainer**: Only when the repository explicitly opts in, agents may close beads, run quality gates, commit, and push as part of session close. A current "do not commit" or "do not push" instruction still wins.

## Session Completion

This protocol applies when ending a Beads implementation workflow. It is subordinate to explicit user, repository, and orchestrator instructions.

1. **File issues for remaining work** - Create beads for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **Handle git/sync by active profile**:
   ```bash
   # Conservative/minimal/default: report status and proposed commands; wait for approval.
   git status

   # Team-maintainer opt-in only, unless current instructions forbid it:
   git pull --rebase
   git push
   git status
   ```
5. **Hand off** - Summarize changes, validation, issue status, and any blocked sync/commit/push step

**Critical rules:**
- Explicit user or orchestrator instructions override this Beads block.
- Do not commit or push without clear authority from the active profile or the current user request.
- If a required sync or push is blocked, stop and report the exact command and error.
<!-- END BEADS INTEGRATION -->
