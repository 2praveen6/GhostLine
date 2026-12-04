# Validation

## What is validated

- **Schemas** (`src/schemas/index.ts`, Zod 4): all external data is parsed before use or storage.
- **`validateNetwork`** (`src/engine/validation.ts`): network consistency checks (e.g. duplicate and self-loop connections).
- **Import limits** (`src/storage/jsonIO.ts`): 1 MB file size (checked before parsing), 100 people, 500 connections.
- **IndexedDB reads** (`src/storage`): stored projects are validated on read. Invalid records are not passed to the UI.

## Test inventory

The Vitest suite contains 32 files. The separate Playwright suite runs against the production build.

| File | Covers | Tests |
|---|---|---|
| tests/unit/graph.test.ts | graph helpers | 8 |
| tests/unit/reachability.test.ts | reachability, depths, N/A case | 20 |
| tests/unit/failures.test.ts | failure application | 5 |
| tests/unit/validation.test.ts | `validateNetwork` | 8 |
| tests/unit/stressTest.test.ts | stress test ranking, `splitCriticality` | 13 |
| tests/unit/recovery.test.ts | link-budget recovery | 15 |
| tests/unit/signalKit.test.ts | Last Signal Kit | 23 |
| tests/unit/drills.test.ts | drills | 19 |
| tests/unit/scenarios.test.ts | built-in scenarios | 16 |
| tests/unit/revivalScenarios.test.ts | revival scenarios | 2 |
| tests/unit/jsonIO.test.ts | JSON export/import, limits | 11 |
| tests/unit/projectStorage.test.ts | project storage | 8 |
| tests/unit/autosave.test.ts | autosave | 3 |
| tests/unit/precache.test.ts | precache list and release version | 4 |
| tests/unit/serviceWorker.test.ts | `sw.js` in a sandbox | 5 |
| tests/unit/onlineStatus.test.ts | online status hook | 2 |
| tests/unit/printView.test.tsx | print view | 5 |
| tests/unit/drillPanel.test.tsx | drill panel | 3 |
| tests/unit/appShell.test.tsx | app shell, navigation | 4 |
| tests/unit/commandCenter.test.tsx | Command Center and guided recovery | 4 |
| tests/unit/graphStatus.test.ts | graph node/edge status | 5 |
| tests/unit/metricsDashboard.test.tsx | metrics dashboard | 4 |
| tests/unit/networkGraph.test.tsx | network graph component | 4 |
| tests/unit/personNode.test.tsx | person node | 4 |
| tests/unit/revivalPage.test.tsx | Revival Engine page | 3 |
| tests/unit/contrast.test.ts | WCAG contrast | 58 |
| tests/unit/a11yLabels.test.tsx | accessible names | 10 |
| tests/unit/keyboard.test.tsx | keyboard operation | 12 |
| tests/properties/reachability.properties.test.ts | reachability invariants | 6 |
| tests/properties/recovery.properties.test.ts | recovery invariants | 1 |
| tests/properties/stressTest.properties.test.ts | stress test invariants | 1 |
| tests/properties/jsonIO.properties.test.ts | export/import round trip | 1 |
| **Vitest total** | 32 files | **287** |

## Judge walkthrough in Chromium

- The fictional College Department Cascade starts at 18 of 18 members reached. An SMS outage leaves 8 of 18 reached. Three permitted routes recover seven members, taking reachability from 44.4% to 83.3%.
- Browser tests exercise Apply, Undo, the printed comparison, PDF generation, and restoration of the original project after the demo and a reload.
- Browser tests also exercise the mobile drawer at 390 px and reload the app offline after the service worker controls the page.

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

## Critical-member ranking

`rankCriticalMembers` ranks every available person, coordinators included. `splitCriticality` (`src/engine/stressTest.ts`) partitions that ranking by role, order preserved, and computes the effect of every available coordinator being unavailable at once with `multiSourceBFS`. Ghost Scan shows "Coordinator failures" and "Member failures" tables plus a callout built from that result. Unit tests cover the partition, equality with a direct `multiSourceBFS`, a network with no coordinators, N/A reachability, and no mutation.

## Offline check

`tests/unit/serviceWorker.test.ts` runs the worker template in a simulated worker environment. Vite embeds the versioned shell manifest from each release in `dist/sw.js`. An update waits for old tabs to close before taking over. The previous worker stays active if the update cannot cache the complete shell.

## Dependency audit (task 49)

`npm audit --omit=dev`: **0 vulnerabilities** after the Zod upgrade below.

- **Production, before the fix:** one finding, `zod` 3.25.76, high, GHSA-mrhx-c7xc-m3w5 "Zod can exhaust memory while validating oversized constrained collections" (CWE-770, CVSS 7.5). Affected range `<4.6.6`. No patched 3.x exists (3.25.76 is the latest 3.x). The fix was semver-major (4.6.7).
- **Zod decision:** upgraded to `zod@^4.6.7` (installed 4.6.7). The schemas use `z.string().datetime()`, `.strict()`, `z.enum`, `z.literal` and `z.array().max()`, all still supported. Typecheck, all tests (275 at the time) and the build passed with no schema or message changes, so the import limits and the error list in `parseImport` behave as before. The build prints two Rollup warnings about comment annotations inside `node_modules/zod/v4`; they do not affect output.
- **Actual exposure of the old version:** Zod parses untrusted input in two places: JSON import (after the 1 MB size check, with `people` capped at 100 and `connections` at 500) and IndexedDB reads. The size check bounds the input, so the exposure was limited, but the upgrade removes the finding.
- **Dev-only (`npm audit`, 13 total: 8 moderate, 2 high, 3 critical), not upgraded:**
  - `vite` (high) and `esbuild` (moderate): dev-server issues. Fix is vite 8.
  - `vitest` and `@vitest/ui` (critical), `tinypool` (critical), `vite-node` (moderate): test runner and UI server. Fix is vitest 5.
  - `@typescript-eslint/*` and `minimatch` (moderate): lint tooling. Fix is typescript-eslint 8.
  - None of these ship in the static bundle. `npm audit fix --force` was not run.

## Dependency-upgrade results (task 49)

- `npm run typecheck`: exit 0, no errors.
- `npx vitest run`: 32 files, 280 tests passed.
- `npm run build`: succeeded, 219 modules, no chunk-size warning.
  - `vendor-react` 141.96 kB (gzip 45.49 kB), `vendor-reactflow` 144.43 kB (gzip 47.33 kB), `index` 293.19 kB (gzip 87.07 kB).
  - CSS: `index` 22.99 kB, `vendor-reactflow` 7.04 kB.
- Unused dependencies removed earlier: immer, uuid, @types/uuid, recharts.

## Known limitations

- No undo/redo for graph edits.
- No minimap. A duplicate `@reactflow/core` copy broke the React Flow `Controls` and `MiniMap`, so the graph uses custom zoom and fit buttons.
- The OS-level PWA install prompt and screen reader output still need manual verification.
- Dev-tooling audit findings remain (see above).

## Accessibility audit (task 39)

Automated, in jsdom: `tests/unit/contrast.test.ts` (WCAG contrast of theme tokens and the text/background pairs used in `src/`, plus the global focus ring), `tests/unit/a11yLabels.test.tsx` (every button, input, select, textarea and link on all seven pages has a non-empty accessible name; visible text is contained in the aria-label), `tests/unit/keyboard.test.tsx` (skip link, sidebar, collapse, drawer, forms, failure toggles, Revival, Drill, print, and no unreplaced `outline-none`). axe-core is not installed, so names are computed directly.

Keyboard model for the graph: React Flow nodes are focusable (`nodesFocusable`), but the People and Connections tables and the node inspector are the supported keyboard path for editing. React Flow's Space (pan) and Backspace/Delete (remove node) shortcuts are disabled so Space activates buttons and deletions go through the store.

Playwright exercises mobile drawer focus and visibility. Screen reader output, visual focus styles and React Flow arrow-key moves still need manual verification.
