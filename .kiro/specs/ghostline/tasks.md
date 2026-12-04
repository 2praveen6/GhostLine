# Implementation Plan: GhostLine

This plan converts the GhostLine design into discrete coding tasks grouped by phase. Each task targets one or more source files and is traceable to specific acceptance criteria. Tasks marked `*` are optional (test tasks or P1/P2 features) and may be skipped for a faster MVP.

## Overview

GhostLine is a browser-only emergency communication planning tool. The implementation follows the design document, building from types and engine logic upward through stores, persistence, UI components, and accessibility, ending with optional P1/P2 enhancements.

## Tasks

### Phase 1 — Types, Schemas and Interfaces
*Establishes shared TypeScript interfaces and Zod validation schemas used by every other module.*

- [x] 1. Define shared TypeScript interfaces (`src/types/index.ts`)
  - Declare `Person`, `Link`, `ChannelType`, `TelephoneTree`, `Scenario`, `SimulationResult`, `FailureLogEntry`, `TreeMetrics`, `StressTestEntry`, `RecoveryStep`, and `RecoveryPlan` interfaces with strict TypeScript types.
  - _Requirements: R1.3, R1.5, R2.3, R3.1, R5.1, R6.1, R8.1_

- [x] 2. Define Zod validation schemas (`src/schemas/index.ts`)
  - Implement `ChannelTypeSchema`, `PersonSchema`, `LinkSchema`, `TelephoneTreeSchema`, `ScenarioSchema`, and `FailureLogEntrySchema` with Zod, including defaults for optional fields and ISO-8601 datetime validation on `savedAt`.
  - _Requirements: R8.4, R8.5, R7.3_

- [ ]* 3. Write unit tests for schema validation (`tests/unit/schemas.test.ts`)
  - Test that `ScenarioSchema.safeParse` accepts valid payloads, rejects missing required fields, and returns null-safe failures for each invalid case.
  - _Requirements: R8.4, R8.5_

---

### Phase 2 — Engine: Reachability
*Implements multi-source BFS and the reachability fraction computation (CP-2A, CP-2B, CP-2C).*

- [x] 4. Implement `multisourceBFS` (`src/engine/reachability.ts`)
  - Build a directed adjacency map of active non-failed links between non-failed persons, seed the queue from non-failed sources, and return the set of visited person IDs excluding sources.
  - _Requirements: R2.2_

- [ ] 5. Implement `computeReachability` (`src/engine/reachability.ts`)
  - Call `multisourceBFS`, compute the fraction of non-source non-failed persons reached, guard for empty-source (return 0) and zero-denominator (return 1), and round to four decimal places.
  - _Requirements: R2.3, R2.4, R2.5, R2.6_

- [x]* 6. Write unit tests for reachability (`tests/unit/reachability.test.ts`)
  - Cover empty graph, single node, fully-connected graph, disconnected components, all-failed graph, no-source, and zero-non-source-denominator cases.
  - _Requirements: R2.2, R2.3, R2.4, R2.5, R2.6_

- [x]* 7. Write property tests for reachability (`tests/properties/reachability.properties.test.ts`)
  - Use `fast-check` with ≥100 iterations to verify monotone coverage (CP-2A), BFS completeness (CP-2B), and range invariant (CP-2C) for arbitrary trees and source sets.
  - _Requirements: CP-2A, CP-2B, CP-2C_

---

### Phase 3 — Engine: Simulation
*Implements `applyFailures` and `computeSimulationResult`, preserving immutability of the original tree (CP-3A, CP-3B).*

- [ ] 8. Implement `applyFailures` (`src/engine/simulator.ts`)
  - Deep-clone the input `TelephoneTree`, set `failed = true` on matching persons and links (by ID and channel), silently skip unknown IDs, and return the mutated clone without touching the original.
  - _Requirements: R3.1, R3.2, R3.3, R3.6_

- [ ] 9. Implement `computeSimulationResult` (`src/engine/simulator.ts`)
  - Call `applyFailures`, build the `failureLog` (capped at 1,000 entries with ISO-8601 timestamps), invoke `multisourceBFS`, count weakly-connected components and isolated persons, and assemble `SimulationResult`.
  - _Requirements: R3.4, R3.5, R3.7_

- [ ]* 10. Write unit tests for simulation (`tests/unit/simulator.test.ts`)
  - Test immutability via deep-equality check on the original, channel-type mass failure, unknown-ID tolerance, failure log capping at 1,000 entries, and clear-simulation reset.
  - _Requirements: R3.1, R3.2, R3.3, R3.5, R3.6, R3.7_

- [ ]* 11. Write property tests for simulation (`tests/properties/simulator.properties.test.ts`)
  - Use `fast-check` to verify that `applyFailures` never mutates its input (CP-3A) and that adding a superset of failures never increases reachability (CP-3B).
  - _Requirements: CP-3A, CP-3B_

---

### Phase 4 — Engine: Stress Test
*Implements the per-person criticality stress test with lexicographic tie-breaking (CP-4A, CP-4B).*

- [x] 12. Implement `runStressTest` (`src/engine/stressTest.ts`)
  - Compute baseline reachability, then for each non-failed non-source person clone the tree, mark it failed, recompute reachability, record `criticalityScore = baseline − result`, and return the list sorted descending by score with lexicographic tie-breaking on person ID.
  - _Requirements: R4.1, R4.2, R4.3, R4.4_

- [x]* 13. Write unit tests for stress test (`tests/unit/stressTest.test.ts`)
  - Test empty-eligible-persons returns `[]`, single-person graph, sources-only graph, and correct descending sort with lexicographic tie-break.
  - _Requirements: R4.1, R4.3, R4.4_

- [x]* 14. Write property tests for stress test (`tests/properties/stressTest.properties.test.ts`)
  - Use `fast-check` to assert that every criticality score is ≥ 0 (CP-4A) and ≤ baseline reachability (CP-4B) across arbitrary trees and source sets.
  - _Requirements: CP-4A, CP-4B_

---

### Phase 5 — Engine: Recovery
*Implements the greedy backup-link recovery algorithm with budget enforcement (CP-5A, CP-5B, CP-5C, CP-5D).*

- [x] 15. Implement `computeRecoveryPlan` (`src/engine/recovery.ts`)
  - Greedily activate the highest-marginal-gain backup link per iteration (lexicographic tie-break), stop when budget is exhausted or no candidate improves reachability, set `reason = "no improvement available"` when stopping early, and return `RecoveryPlan`.
  - _Requirements: R5.2, R5.3, R5.4, R5.5, R5.6_

- [x]* 16. Write unit tests for recovery (`tests/unit/recovery.test.ts`)
  - Test budget = 0 returns empty plan, no-improvement returns reason string, single candidate, and budget exhaustion.
  - _Requirements: R5.4, R5.6_

- [x]* 17. Write property tests for recovery (`tests/properties/recovery.properties.test.ts`)
  - Use `fast-check` to verify feasibility (steps ⊆ candidates, CP-5A), budget compliance (CP-5B), monotone recovery (CP-5C), and idempotence on identical inputs (CP-5D).
  - _Requirements: CP-5A, CP-5B, CP-5C, CP-5D_

---

### Phase 6 — Engine: Metrics
*Implements `computeTreeMetrics` including the ResilienceScore formula with clamping (CP-6A).*

- [ ] 18. Implement `computeTreeMetrics` (`src/engine/metrics.ts`)
  - Compute all six metrics using `REACHABILITY_WEIGHT = 0.7` and `ISOLATION_WEIGHT = 0.3` as named constants, clamping `resilienceScore` to [0, 1], and returning all-zero without throwing when `personCount = 0`.
  - _Requirements: R6.1, R6.2, R6.5, R6.6_

- [ ]* 19. Write unit tests for metrics (`tests/unit/metrics.test.ts`)
  - Test zero-person graph, ResilienceScore formula spot-checks with known inputs, and clamping at both bounds.
  - _Requirements: R6.2, R6.5, R6.6_

- [ ]* 20. Write property tests for metrics (`tests/properties/metrics.properties.test.ts`)
  - Use `fast-check` to verify that `resilienceScore` for a subset tree is ≤ the original tree's score (CP-6A) across arbitrary trees.
  - _Requirements: CP-6A_

---

### Phase 7 — State Layer
*Implements the three Zustand stores that mediate between UI and engine without coupling them.*

- [ ] 21. Implement `treeStore` (`src/store/treeStore.ts`)
  - Implement `addPerson`, `removePerson`, `addLink`, `removeLink`, `editPerson`, `editLink`, `setSource`, `markPersonFailed`, `undo`, and `redo` actions with Immer, enforcing 100-person/500-link limits, duplicate-link prevention, undo/redo stack capped at 100, and rebuilding `simulated` on each mutation.
  - _Requirements: R1.1, R1.2, R1.3, R1.4, R1.5, R1.6, R1.7, R1.8, R2.1, R2.8_

- [ ] 22. Implement `simulationStore` (`src/store/simulationStore.ts`)
  - Implement `addFailure`, `removeFailure`, `clearSimulation`, `runSimulation`, `runStressTest`, and `computeRecovery` actions, delegating to engine functions and signalling `running = true` while computing.
  - _Requirements: R3.4, R3.7, R4.1, R5.1, R5.2_

- [ ] 23. Implement `scenarioStore` (`src/store/scenarioStore.ts`)
  - Implement load/save/rename/delete scenario actions backed by `scenarioStorage`, inject built-in scenarios as non-mutable entries at startup, and enforce the 50-scenario soft limit by emitting a warning notification.
  - _Requirements: R7.1, R7.2, R8.1, R8.2, R8.6, R8.7_

---

### Phase 8 — Persistence
*Implements IndexedDB-backed storage and JSON export/import with full Zod validation on every read path (CP-8A).*

- [x] 24. Implement `scenarioStorage` (`src/storage/scenarioStorage.ts`)
  - Use `idb` to create `ghostline-db` v1 with a `scenarios` object store, and implement `listScenarios`, `loadScenario`, `saveScenario`, and `deleteScenario`, calling `ScenarioSchema.safeParse` on every read and logging Zod errors + returning `null` on failure.
  - _Requirements: R8.1, R8.5_

- [x] 25. Implement `jsonIO` (`src/storage/jsonIO.ts`)
  - Implement `exportScenario` (JSON.stringify with 2-space indent, filename derived from scenario name) and `importScenario` (JSON.parse in try/catch then `ScenarioSchema.safeParse`, returning `null` on any failure).
  - _Requirements: R8.3, R8.4_

- [x]* 26. Write property tests for JSON round-trip (`tests/properties/jsonIO.properties.test.ts`)
  - Use `fast-check` to generate arbitrary valid `Scenario` objects and assert that `importScenario(exportScenario(S))` returns a structurally equivalent scenario (CP-8A).
  - _Requirements: CP-8A_

---

### Phase 9 — Built-In Scenarios
*Creates the three factory functions that produce the built-in telephone-tree graphs.*

- [x] 27. Implement built-in scenario factories (`src/scenarios/index.ts`)
  - Write `makeElementarySchool` (25 persons, three-level star-of-stars, Phone + SMS), `makeCollegeCampus` (60 persons, clustered departments, Email + SMS + Radio), and `makeDistrictMutualAid` (40 persons, ring-with-chords, Phone + Radio + Email), each validated with `ScenarioSchema.safeParse` before export.
  - _Requirements: R7.1, R7.2, R7.3_

---

### Phase 10 — Graph Canvas and Toolbar
*Renders the React Flow canvas with custom person nodes and the top toolbar with undo/redo and scenario controls.*

- [ ] 28. Implement `PersonNode` (`src/components/graph/PersonNode.tsx`)
  - Create a custom React Flow node that displays person label, a failed badge when `failed = true`, and a source badge when the person is in the source set, dispatching `treeStore` actions on click for label edit and failure toggle.
  - _Requirements: R1.3, R1.6, R2.1, R3.1_

- [ ] 29. Implement `GraphCanvas` (`src/components/graph/GraphCanvas.tsx`)
  - Render a React Flow canvas reading from `treeStore`, wiring node/edge add, remove, and position-persist actions, using `PersonNode` for all person nodes and enforcing no-self-loop validation on edge creation.
  - _Requirements: R1.1, R1.3, R1.4, R1.5, R1.8, R2.1_

- [ ] 30. Implement `GraphToolbar` (`src/components/graph/GraphToolbar.tsx`)
  - Render buttons for add person, undo, redo, scenarios menu, run simulation, and clear simulation, each with an `aria-label`, dispatching the corresponding `treeStore` or `simulationStore` action on activation.
  - _Requirements: R1.7, R8.2, R9.3, R9.5_

---

### Phase 11 — Simulation UI
*Provides the failure, stress-test, and recovery panels that drive and display simulation results.*

- [ ] 31. Implement `FailurePanel` (`src/components/simulation/FailurePanel.tsx`)
  - Render controls to select persons, links, and channel types to mark as failed, dispatch `simulationStore.addFailure`, and provide a clear-simulation button that calls `simulationStore.clearSimulation`.
  - _Requirements: R3.1, R3.2, R3.3, R3.4, R3.7_

- [ ] 32. Implement `StressTestPanel` (`src/components/simulation/StressTestPanel.tsx`)
  - Render a trigger button, dispatch `simulationStore.runStressTest`, show a progress indicator while `running = true` and the graph has ≥ 50 persons, and display the top-10 (or fewer) results from `stressResult`.
  - _Requirements: R4.1, R4.5, R9.6_

- [x] 33. Implement `RecoveryPanel` (`src/components/simulation/RecoveryPanel.tsx`)
  - Render a backup-candidate picker (multi-select of active links), a link-budget number input, a compute button that dispatches `simulationStore.computeRecovery`, and display of projected reachability and ordered recovery steps.
  - _Requirements: R5.1, R5.2, R5.4, R5.5, R5.6, R5.7_

---

### Phase 12 — Metrics UI
*Shows the two-column before/after metrics dashboard fed entirely by engine outputs.*

- [ ] 34. Implement `MetricsDashboard` (`src/components/metrics/MetricsDashboard.tsx`)
  - Render a two-column layout with original-tree and simulated-tree `TreeMetrics` side by side, falling back to `computeTreeMetrics(original, sources)` for both columns when no simulation is active, displaying all six metrics with values sourced exclusively from the engine.
  - _Requirements: R6.1, R6.3, R6.4, R6.5_

---

### Phase 13 — Scenario and Source UI
*Provides source designation, scenario management, and the notification system.*

- [ ] 35. Implement `SourceSelector` (`src/components/common/SourceSelector.tsx`)
  - Render a checkbox list of non-failed persons and dispatch `treeStore.setSource` on each toggle, automatically unchecking any person that becomes failed.
  - _Requirements: R2.1, R2.8_

- [ ] 36. Implement `NotificationToast` (`src/components/common/NotificationToast.tsx`)
  - Render auto-dismissing toast notifications (< 5 s) for error, warning, and info severity levels, consumed from a lightweight notification queue in Zustand.
  - _Requirements: R1.2, R1.8, R7.4, R8.4, R8.7_

- [ ] 37. Implement `ScenarioManager` (`src/components/common/ScenarioManager.tsx`)
  - Render list of saved and built-in scenarios with save, load, rename, delete, export, and import actions, disabling delete/rename for built-in entries and enforcing the 50-scenario limit warning via `NotificationToast`.
  - _Requirements: R7.2, R7.4, R8.1, R8.2, R8.3, R8.4, R8.6, R8.7_

---

### Phase 14 — Page and Accessibility
*Assembles EditorPage and wires keyboard navigation, ARIA labels, responsive layout, and dark mode.*

- [x] 38. Implement `EditorPage` layout (`src/pages/EditorPage.tsx`)
  - Compose `GraphToolbar`, `GraphCanvas`, `SourceSelector`, `FailurePanel`, `MetricsDashboard`, `StressTestPanel`, `RecoveryPanel`, `ScenarioManager`, and `NotificationToast` into a responsive sidebar layout that spans 768–1920 px without horizontal scroll and applies Tailwind dark classes via `prefers-color-scheme`.
  - _Requirements: R9.1, R9.4_

- [ ] 39. Add keyboard navigation and ARIA attributes (`src/pages/EditorPage.tsx`, `src/components/graph/GraphToolbar.tsx`)
  - Ensure all primary actions (add person, delete selected person, add link, run simulation, clear simulation, save scenario, open scenario) are reachable via Tab focus and activatable via Enter/Space, with `aria-label` on every icon-only control.
  - _Requirements: R9.3, R9.5_

- [ ]* 40. Write E2E smoke tests (`tests/e2e/editor.spec.ts`)
  - Use Playwright to test add-person → add-link → run-simulation → check reachability displayed, and export → import JSON round-trip.
  - _Requirements: R1.3, R2.3, R3.1, R8.3_

---

### Phase 15 — P1 Tasks (Optional)
*Progressive enhancement features: offline PWA, printable plans, guided drills.*

- [x]* 41. Register service worker for offline PWA (`public/sw.js`, `vite.config.ts`)
  - Configure Vite PWA plugin to generate a service worker that caches all static assets and serves them when offline.
  - _Requirements: R10.1, R10.2, R10.3_

- [x]* 42. Implement printable communication plan view (`src/components/common/PrintView.tsx`)
  - Render a print-friendly list of persons grouped by tree level from each source with channel types, applying CSS print media styles that suppress canvas and navigation chrome.
  - _Requirements: R11.1, R11.2_

- [x]* 43. Implement guided simulation drill module (`src/engine/drills.ts`, `src/components/simulation/DrillPanel.tsx`)
  - Define three pre-scripted drills (single-point failure, channel outage, cascading failure) as step sequences, and render a panel that applies each step, prompts the user to continue, and shows a reachability summary at the end.
  - _Requirements: R12.1, R12.2, R12.3_

---

### Phase 16 — P2 Tasks (Optional)
*Future enhancements: animated failure propagation and CSV contact import.*

- [ ]* 44. Implement animated failure propagation (`src/engine/cascade.ts`, `src/components/graph/GraphCanvas.tsx`)
  - Add a cascade simulation function that emits failure steps with configurable delay (100–2000 ms) and wire a play/pause/step-forward control into `GraphCanvas` to animate each step on the React Flow canvas.
  - _Requirements: R13.1, R13.2_

- [ ]* 45. Implement CSV contact import (`src/storage/csvIO.ts`, `src/components/common/ScenarioManager.tsx`)
  - Parse uploaded CSV files with configurable column bindings, map each valid row to a `Person`, report malformed rows by number and reason, skip them without aborting, and normalise CRLF and LF line endings.
  - _Requirements: R14.1, R14.2, R14.3_

- [ ]* 46. Write property tests for CSV round-trip (`tests/properties/csvIO.properties.test.ts`)
  - Use `fast-check` to generate arbitrary sets of valid `Person` records and assert that export-then-import yields a structurally equivalent set (CP-P2A).
  - _Requirements: CP-P2A_

---

### Phase 17 — Verification and Kiro Automation
*Configures Kiro hooks for focused testing and records actual validation results.*

- [x] 47. Configure Kiro hooks and update validation docs (`.kiro/hooks/`, `docs/validation.md`, `docs/kiro-usage.md`)
  - Add a file-edit hook that runs focused engine tests when `src/engine/**` changes, a post-task hook that runs typecheck and the full test suite, and update the validation and Kiro usage docs with actual results.
  - _Requirements: R2.2, R3.1, R5.2, R8.4_

---

## Notes

- Tasks marked `*` are optional and may be skipped for a faster MVP build.
- Each task references specific requirements for full traceability.
- Property tests use `fast-check` with the default ≥ 100 iterations minimum.
- Each property test file must include a comment: `// Feature: ghostline, Property N: <property title>`.
- Engine modules (`src/engine/`) must never import from `src/store/` or `src/components/`.
- All IndexedDB reads must call `ScenarioSchema.safeParse`; failures log to `console.error` and return `null`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3"] },
    { "id": 2, "tasks": ["4", "5"] },
    { "id": 3, "tasks": ["6", "7"] },
    { "id": 4, "tasks": ["8", "9"] },
    { "id": 5, "tasks": ["10", "11"] },
    { "id": 6, "tasks": ["12"] },
    { "id": 7, "tasks": ["13", "14"] },
    { "id": 8, "tasks": ["15"] },
    { "id": 9, "tasks": ["16", "17"] },
    { "id": 10, "tasks": ["18"] },
    { "id": 11, "tasks": ["19", "20"] },
    { "id": 12, "tasks": ["21", "24", "25"] },
    { "id": 13, "tasks": ["22", "23"] },
    { "id": 14, "tasks": ["26", "27"] },
    { "id": 15, "tasks": ["28", "36"] },
    { "id": 16, "tasks": ["29", "30"] },
    { "id": 17, "tasks": ["31", "32", "33"] },
    { "id": 18, "tasks": ["34", "35", "37"] },
    { "id": 19, "tasks": ["38"] },
    { "id": 20, "tasks": ["39"] },
    { "id": 21, "tasks": ["40"] },
    { "id": 22, "tasks": ["41", "42", "43"] },
    { "id": 23, "tasks": ["44", "45"] },
    { "id": 24, "tasks": ["46"] },
    { "id": 25, "tasks": ["47"] }
  ]
}
```
