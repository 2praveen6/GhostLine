# Kiro usage

## Steering files (`.kiro/steering/`)

- `product.md`: product scope. Emergency communication planning and simulation only, no real alert delivery, fictional data, no guaranteed-outcome claims, original network preserved, metrics come from the engine, no extra features without approval.
- `tech.md`: stack and constraints. React, TypeScript (strict), Vite, Tailwind, React Flow, Zustand, Zod, Dexie, Vitest, fast-check. Static deployment, no backend, lockfile committed, no secrets.
- `structure.md`: directory layout and where code belongs (algorithms in `src/engine`, schemas in `src/schemas`, tests mirror source paths).
- `correctness.md`: algorithm and simulation rules. Directed reachability, failed people and links not traversed, no duplicate or self-loop connections, no mutation, recovery within link budget, reachability in 0–100% with N/A for zero available people, validate external data, determinism.

## Spec (`.kiro/specs/ghostline/`)

`requirements.md`, `design.md` and `tasks.md`. `tasks.md` was used to track task status while tasks were executed one at a time.

## Phases

1. Scaffold: Vite/React/TypeScript project, Tailwind, lint and test config, shared types.
2. Core engine: graph, reachability, failures, validation, stress test.
3. Revival engine: recovery under a link budget, revival scenarios.
4. Persistence, PWA, print and drill: IndexedDB storage, autosave, JSON import/export, service worker and precache, print view, drills, Last Signal Kit.
5. Correctness and hooks: property tests, validation docs, the two hooks below.
6. UI shell and accessibility: app shell with sidebar and mobile drawer, Command Center with guided demo, metrics dashboard, graph legend and node inspector, then an accessibility pass (WCAG contrast test, accessible-name test, keyboard test). Added tests: appShell, commandCenter, graphStatus, metricsDashboard, networkGraph, personNode, revivalPage, contrast, a11yLabels, keyboard.
7. Release audit (task 49): `npm audit` review and Zod 3 to 4.6.7 upgrade to clear the one production finding, `splitCriticality` with separate coordinator and member tables in Ghost Scan, documentation reconciled with `package.json` and the test run (32 files, 280 tests), a secrets and personal-data scan, and a release-scope check. Hooks were not changed.

## Hooks (`.kiro/hooks/`)

| Hook | Trigger | Command |
|---|---|---|
| `engine-focused-tests.kiro.hook` | `fileEdited` on `src/engine/**/*.ts` | `npx vitest --run` on the engine unit test files and `tests/properties`, dot reporter |
| `task-complete-checks.kiro.hook` | `postTaskExecution` | `npm run typecheck && npm test` |

Both use `runCommand`, so no agent call is made. The commands only read files and run checks, so a hook run cannot trigger another edit event. No hooks exist on `tests/` or `docs/`.

## Running checks manually

```
npm run typecheck
npm test
npm run build
npx vitest --run tests/properties
```

Results are recorded in `docs/validation.md`.
