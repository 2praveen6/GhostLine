# Implementation Plan: GhostLine

This plan is reconciled with the implemented code. A task is checked only when its functionality exists; where the implementation uses a different file, the actual file is named in the task. Tasks marked `*` are optional.

## Overview

GhostLine is a browser-only emergency communication planning tool. The plan builds from types and engine logic upward through stores, persistence and UI, then P1/P2 features and release readiness.

## Tasks

### Phase 1 — Types, Schemas and Interfaces

- [x] 1. Define shared TypeScript interfaces (`src/types/index.ts`)
  - Implemented as `Person`, `Connection`, `Network`, `FailureScenario`, `ChannelType`, `ReachabilityResult`, `RecoveryPlan`, `Project`, `ExportFile`, drill and Last Signal Kit types.
  - _Requirements: R1.4, R2.5, R3.1, R5.7, R8.6_

- [x] 2. Define Zod validation schemas (`src/schemas/index.ts`)
  - `NetworkSchema` (100 people, 500 connections), `FailureScenarioSchema`, `ProjectSchema`, strict `ExportFileSchema`, budget 0..500.
  - _Requirements: R8.5, R8.7, R8.8_

- [ ]* 3. Write unit tests for schema validation (`tests/unit/schemas.test.ts`)
  - No schema-only test file exists; schemas are exercised indirectly by `scenarios.test.ts` and `jsonIO.test.ts`.
  - _Requirements: R8.5, R8.8_

---

### Phase 2 — Engine: Reachability

- [x] 4. Implement multi-source BFS (`src/engine/reachability.ts`, `src/engine/graph.ts`)
  - `multiSourceBFS` with sources = available coordinators; `buildAdjacency` excludes failed, self-loop, dangling and inactive backup edges.
  - _Requirements: R2.1, R2.2, R2.3, R2.4_

- [x] 5. Reachability fraction (`src/engine/reachability.ts`)
  - Implemented inside `multiSourceBFS` (no separate `computeReachability`); null when zero eligible; `communicationDepth` added.
  - _Requirements: R2.5, R2.6, R6.3_

- [x]* 6. Write unit tests for reachability (`tests/unit/reachability.test.ts`, `tests/unit/graph.test.ts`)
  - _Requirements: R2.2, R2.5, R2.6_

- [x]* 7. Write property tests for reachability (`tests/properties/reachability.properties.test.ts`)
  - **Properties 1, 2, 3, 4, 5, 6**
  - _Requirements: R2.1, R2.2, R2.5, R2.7, R3.6_

---

### Phase 3 — Engine: Failures

- [x] 8. Implement failure application (`src/engine/failures.ts`, `src/engine/validation.ts`)
  - `applyFailures` returns a new Network; `isPersonAvailable`, `isConnectionActive`, `EMPTY_FAILURES`; `validateNetwork`. The file is `failures.ts`, not `simulator.ts`.
  - _Requirements: R1.5, R1.6, R3.2, R3.3, R3.4_

- [ ] 9. Failure event log and component count (`src/engine/simulator.ts`)
  - Not implemented: there is no `computeSimulationResult`, failure log or component count.
  - _Requirements: none (removed from requirements)_

- [x]* 10. Write unit tests for failures (`tests/unit/failures.test.ts`, `tests/unit/validation.test.ts`)
  - Covers `applyFailures` immutability, channel and connection failure, and availability.
  - _Requirements: R1.5, R3.2, R3.3, R3.4_

- [x]* 11. Write property tests for failure invariants (`tests/properties/reachability.properties.test.ts`)
  - Monotone failure and purity properties live in the reachability property file; there is no `simulator.properties.test.ts`.
  - **Properties 4, 6**
  - _Requirements: R3.4, R3.6_

---

### Phase 4 — Engine: Stress Test

- [x] 12. Implement `rankCriticalMembers` (`src/engine/stressTest.ts`)
  - Ranks available people by newly isolated members, then drop, then id.
  - _Requirements: R4.1, R4.2, R4.3, R4.5_

- [x]* 13. Write unit tests for stress test (`tests/unit/stressTest.test.ts`)
  - _Requirements: R4.1, R4.2, R4.5_

- [x]* 14. Write property tests for stress test (`tests/properties/stressTest.properties.test.ts`)
  - **Property 7**
  - _Requirements: R4.1, R4.2, R4.3_

---

### Phase 5 — Engine: Recovery

- [x] 15. Implement multi-scenario `computeRecoveryPlan` (`src/engine/recovery.ts`)
  - Summed-gain greedy selection, lexicographic tie-break, budget 0..500, rejection reasons, stop reasons, unrecoverable members, average and worst resilience; `evaluateCandidates`, `summarizeResilience`, `applyRecoveryPlan`.
  - _Requirements: R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8, R5.10_

- [x]* 16. Write unit tests for recovery (`tests/unit/recovery.test.ts`)
  - _Requirements: R5.4, R5.5, R5.6, R5.7_

- [x]* 17. Write property tests for recovery (`tests/properties/recovery.properties.test.ts`)
  - **Property 8**
  - _Requirements: R5.2, R5.4, R5.9, R5.11_

---

### Phase 6 — Engine: Metrics

- [ ] 18. Implement `computeTreeMetrics` (`src/engine/metrics.ts`)
  - Not implemented. The ResilienceScore formula was removed from requirements; metrics come from `multiSourceBFS`, `communicationDepth` and `summarizeResilience`.
  - _Requirements: none (removed from requirements)_

- [ ]* 19. Write unit tests for metrics (`tests/unit/metrics.test.ts`)
  - Not present (no `metrics.ts`). `metricsDashboard.test.tsx` tests the UI component only.
  - _Requirements: none_

- [ ]* 20. Write property tests for metrics (`tests/properties/metrics.properties.test.ts`)
  - Not present.
  - _Requirements: none_

---

### Phase 7 — State Layer

- [ ] 21. Implement network store (`src/store/networkStore.ts`)
  - Implemented: add/update/remove person, add/remove connection, move person, limits 100/500, load sample, revival undo and reset. Not implemented: undo/redo of graph edits, so the task stays unchecked.
  - _Requirements: R1.1, R1.2, R1.3, R1.4, R1.7_

- [x] 22. Implement failure and revival state (`src/store/networkStore.ts`, `src/store/revivalScenarios.ts`, `src/store/graphStatus.ts`)
  - Failure toggles, `clearFailures`, scenario selection, budget, `useCriticalMembers`, `useRecoveryPlan`, `computeGraphStatus`. There is no separate `simulationStore`.
  - _Requirements: R3.1, R3.5, R4.4, R5.1, R9.2_

- [x] 23. Implement project management (`src/storage/projectStorage.ts`, `src/pages/ProjectsPage.tsx`)
  - Covers the former `scenarioStore`: list, open, create, rename, delete, import and export projects. Built-in protection and the 50-project soft limit are not implemented.
  - _Requirements: R8.3, R8.4, R8.10_

---

### Phase 8 — Persistence

- [x] 24. Implement Dexie storage (`src/storage/db.ts`, `src/storage/projectStorage.ts`, `src/storage/autosave.ts`)
  - Dexie database `ghostline` with `projects` and `meta`; reads validated with `ProjectSchema` and `validateNetwork`; debounced autosave. Replaces `scenarioStorage`.
  - _Requirements: R8.1, R8.2, R8.5_

- [x] 25. Implement JSON export and import (`src/storage/jsonIO.ts`)
  - `exportProject`, `exportFileName`, `parseImport` (format `ghostline-network` v1, 1 MB limit), `readFileText`.
  - _Requirements: R8.6, R8.7, R8.8_

- [x]* 26. Write property tests for JSON round-trip (`tests/properties/jsonIO.properties.test.ts`)
  - **Property 9**
  - _Requirements: R8.9_

---

### Phase 9 — Built-In Scenarios

- [x] 27. Implement sample scenarios (`src/scenarios/index.ts`)
  - `small-school` (10 people), `college-department` (20), `district-mutual-aid` (40); tested in `tests/unit/scenarios.test.ts`.
  - _Requirements: R7.1, R7.2, R7.3_

---

### Phase 10 — Graph Canvas and Toolbar

- [x] 28. Implement `PersonNode` (`src/components/graph/PersonNode.tsx`)
  - _Requirements: R9.1, R9.2_

- [x] 29. Implement graph canvas (`src/components/graph/NetworkGraph.tsx`, `flowElements.ts`, `GraphLegend.tsx`, `NodeInspector.tsx`)
  - The canvas file is `NetworkGraph.tsx`.
  - _Requirements: R1.7, R9.1, R9.2, R9.3_

- [ ] 30. Implement `GraphToolbar` with undo/redo (`src/components/graph/GraphToolbar.tsx`)
  - Not implemented; no toolbar file and no undo/redo.
  - _Requirements: none (undo/redo is future)_

---

### Phase 11 — Simulation UI

- [x] 31. Implement failure controls (`src/pages/GhostScanPage.tsx`)
  - Person, channel and connection failure toggles and a clear button live in the Ghost Scan page; there is no `FailurePanel`.
  - _Requirements: R3.1, R3.5_

- [x] 32. Implement critical-member display (`src/pages/GhostScanPage.tsx`)
  - Shows the top 10 from `useCriticalMembers(10)`; there is no `StressTestPanel` and no progress indicator.
  - _Requirements: R4.4_

- [x] 33. Implement `RecoveryPanel` (`src/components/simulation/RecoveryPanel.tsx`, `src/pages/RevivalEnginePage.tsx`)
  - _Requirements: R5.1, R5.7, R5.8, R5.10_

---

### Phase 12 — Metrics UI

- [x] 34. Implement `MetricsDashboard` (`src/components/metrics/MetricsDashboard.tsx`)
  - Shows engine-derived reachability, with N/A for null.
  - _Requirements: R6.1, R6.2, R6.4_

---

### Phase 13 — Source and Notification UI

- [ ] 35. Implement `SourceSelector`
  - Not implemented; Sources are derived from Coordinator roles, which are edited in `NodeInspector.tsx` and `NetworkBuilderPage.tsx`.
  - _Requirements: R2.1_

- [ ] 36. Implement `NotificationToast`
  - Not implemented; store actions return error messages that pages display inline.
  - _Requirements: none_

- [x] 37. Implement project manager UI (`src/pages/ProjectsPage.tsx`)
  - Covers the former `ScenarioManager`.
  - _Requirements: R8.3, R8.4, R8.10_

---

### Phase 14 — Page and Accessibility

- [x] 38. Implement application layout (`src/App.tsx`, `src/components/layout/AppShell.tsx`, `Sidebar.tsx`, `src/pages/*`)
  - Replaces `EditorPage`: sidebar shell with seven pages. Dark mode and viewport-range checks are not implemented.
  - _Requirements: R9.1, R13.1_

- [x] 39. Keyboard navigation and ARIA audit
  - `aria-label` attributes exist on controls, but keyboard operation and contrast have not been verified.
  - _Requirements: R9.4_

- [ ]* 40. Write E2E smoke tests (`tests/e2e/editor.spec.ts`)
  - Not present.
  - _Requirements: none_

---

### Phase 15 — P1 Tasks

- [x]* 41. Register service worker for offline PWA (`public/sw.js`, `src/pwa/*`, `vite.config.ts`)
  - A custom precache-manifest Vite plugin and hand-written `sw.js`; no Vite PWA plugin.
  - _Requirements: R10.1, R10.2, R10.3, R10.4, R10.5, R10.6_

- [x]* 42. Implement printable plan and Last Signal Kit (`src/components/common/PrintView.tsx`, `src/engine/signalKit.ts`, `src/pages/LastSignalKitPage.tsx`)
  - _Requirements: R11.1, R11.2, R11.3, R11.4_

- [x]* 43. Implement guided drills (`src/engine/drills.ts`, `src/components/simulation/DrillPanel.tsx`, `src/pages/DrillPage.tsx`, `src/store/drillStore.ts`)
  - _Requirements: R12.1, R12.2, R12.3, R12.4, R12.5, R12.6_

---

### Phase 16 — P2 Tasks (Future)

- [ ]* 44. Implement animated failure propagation (`src/engine/cascade.ts`)
  - Not implemented.
  - _Requirements: F2_

- [ ]* 45. Implement CSV contact import (`src/storage/csvIO.ts`)
  - Not implemented.
  - _Requirements: F3_

- [ ]* 46. Write property tests for CSV round-trip (`tests/properties/csvIO.properties.test.ts`)
  - Not implemented.
  - _Requirements: F3_

---

### Phase 17 — Verification and Kiro Automation

- [x] 47. Configure Kiro hooks and update validation docs (`.kiro/hooks/`, `docs/validation.md`, `docs/kiro-usage.md`)
  - Hooks: `engine-focused-tests.kiro.hook`, `task-complete-checks.kiro.hook`.
  - _Requirements: R2.2, R5.2, R8.9_

---

### Phase 18 — Release Readiness

- [x] 48. Release readiness (README.md, LICENSE, vercel.json, docs)
  - Review `npm audit` output and record accepted findings.
  - Write README.md with setup, demo steps and limitations.
  - Add an MIT LICENSE file.
  - Add `vercel.json` for a static build with an SPA rewrite to `/index.html` and headers for `/sw.js` (no-cache, `Service-Worker-Allowed: /`).
  - Ensure `.kiro` is tracked in git and not ignored.
  - _Requirements: R10.1, R10.2_

---

### Phase 19 — Final Release Audit
*Security review, coordinator-aware criticality reporting and documentation reconciliation.*

- [x] 49. Final release audit (`package.json`, `src/engine/stressTest.ts`, `docs/`, `README.md`)
  - Review production dependency vulnerabilities, separate coordinator failures from member failures in criticality reporting, reconcile documentation with actual code and results, and verify release configuration.
  - _Requirements: R4.1, R8.4_

## Notes

- Tasks marked `*` are optional.
- Property tests use `fast-check` with at least 100 runs and the tag `// Feature: ghostline, Property: <title>`.
- Engine modules must not import from `src/store/` or `src/components/`.
- Implemented without a numbered task: Command Center and guided demo (`CommandCenterPage.tsx`, `DemoGuide.tsx`, `demoStore.ts`), project autosave, graph status colouring (`graphStatus.ts`).
- Future items are listed in requirements.md under "Not implemented / future".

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
    { "id": 25, "tasks": ["47"] },
    { "id": 26, "tasks": ["48"] },
    { "id": 27, "tasks": ["49"] }
  ]
}
```
