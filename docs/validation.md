# Validation

## What is validated

- **Schemas** (`src/schemas/index.ts`, Zod): all external data is parsed before use or storage.
- **`validateNetwork`** (`src/engine/validation.ts`): network consistency checks (e.g. duplicate and self-loop connections).
- **Import limits** (`src/storage/jsonIO.ts`): 1 MB file size, 100 people, 500 connections.
- **IndexedDB reads** (`src/storage`): stored projects are validated on read. Invalid records are not passed to the UI.

## Test inventory

| File | Covers | Tests |
|---|---|---|
| tests/unit/graph.test.ts | graph helpers | 8 |
| tests/unit/reachability.test.ts | reachability, depths, N/A case | 20 |
| tests/unit/failures.test.ts | failure application | 5 |
| tests/unit/validation.test.ts | `validateNetwork` | 8 |
| tests/unit/stressTest.test.ts | stress test ranking | 8 |
| tests/unit/recovery.test.ts | link-budget recovery | 15 |
| tests/unit/signalKit.test.ts | Last Signal Kit | 19 |
| tests/unit/drills.test.ts | drills | 19 |
| tests/unit/scenarios.test.ts | built-in scenarios | 16 |
| tests/unit/revivalScenarios.test.ts | revival scenarios | 2 |
| tests/unit/jsonIO.test.ts | JSON export/import, limits | 11 |
| tests/unit/projectStorage.test.ts | project storage | 8 |
| tests/unit/autosave.test.ts | autosave | 3 |
| tests/unit/precache.test.ts | precache list | 3 |
| tests/unit/serviceWorker.test.ts | `sw.js` in a sandbox | 5 |
| tests/unit/onlineStatus.test.ts | online status hook | 2 |
| tests/unit/printView.test.tsx | print view | 4 |
| tests/unit/drillPanel.test.tsx | drill panel | 3 |
| tests/properties/reachability.properties.test.ts | reachability invariants | 6 |
| tests/properties/recovery.properties.test.ts | recovery invariants | 1 |
| tests/properties/stressTest.properties.test.ts | stress test invariants | 1 |
| tests/properties/jsonIO.properties.test.ts | export/import round trip | 1 |
| **Total** | 22 files | **168** |

## Property tests

All use fast-check with `seed: 42`, `numRuns: 100`.

- Reachability is in [0,1] or null; reached and isolated sets partition the eligible set.
- Reached set and depths match a naive fixpoint reference.
- Each reached member's depth is 1 + the minimum depth of an active predecessor.
- Adding a failure never enlarges the reached set.
- Promoting an available member to coordinator never reduces reach of the others.
- Reachability does not mutate inputs and is deterministic.
- Recovery invariants (budget respected, reachability not reduced).
- Stress test: drop in [0,1], `newlyIsolated >= 0`, sorted by comparator, pure.
- `parseImport(exportProject(p))` returns `p`.

## Offline check

`tests/unit/serviceWorker.test.ts` runs `public/sw.js` in a sandbox. The build writes `dist/sw-manifest.json` (version `6b89d114`) with these files:

- `/assets/index-B7dPORg-.js`
- `/assets/index-CB_xSwkC.css`
- `/icons/favicon.svg`
- `/index.html`
- `/manifest.webmanifest`

## Latest results (2026-12-04)

- `npx tsc --noEmit`: exit 0, no errors.
- `npx vitest --run`: 22 files passed, 168 tests passed, 19.22 s.
- Engine hook command: 12 files, 111 tests passed, 11.59 s.
- Task-complete hook command (`npm run typecheck && npm test`): exit 0, 22 files, 168 tests.
- `npm run build`: succeeded in 5.31 s, 114 modules.
  - `index.html` 0.59 kB, CSS 22.10 kB (gzip 5.00 kB), JS 515.09 kB (gzip 158.99 kB).
  - Warning: a chunk is larger than 500 kB after minification.

## Known limitations

- No real-browser or E2E testing. Playwright is not configured.
- Print output and PWA install/offline behavior have not been verified manually in a browser.
- The JS bundle exceeds the 500 kB warning threshold; no code splitting yet.
- `npm audit` reports findings that have not been reviewed.
