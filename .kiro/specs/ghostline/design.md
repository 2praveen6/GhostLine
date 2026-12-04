# Design Document: GhostLine

## Overview

GhostLine is a browser-only emergency communication planning tool. Users build a directed Network, apply a FailureScenario, scan reachability, get greedy multi-scenario backup recommendations, and print a Last Signal Kit. There is no backend. Engine code is pure TypeScript; state lives in Zustand stores; Projects persist to IndexedDB through Dexie; the app is an offline-capable PWA.

## Architecture

```mermaid
flowchart TD
  UI[pages and components] --> Stores[Zustand stores]
  Stores --> Engine[src/engine pure TS]
  Stores --> Storage[src/storage Dexie and JSON IO]
  Storage --> Schemas[src/schemas Zod]
  Engine --> Types[src/types]
  PWA[src/pwa and public/sw.js] -.-> UI
```

Layer rules:

- `src/engine/` imports only `@/types`, `@/scenarios` (drills only) and other engine modules.
- Components read stores and call engine-backed hooks; they hold no algorithms.
- `src/storage/` imports schemas, types and `engine/validation`.

## Components and Interfaces

### Engine (`src/engine/`)

| Module | Exports |
|--------|---------|
| `graph.ts` | `buildAdjacency(network, failures, activeBackupIds)`: directed, deduplicated, sorted adjacency; skips failed, self-loop, dangling, unavailable-endpoint and inactive backup edges |
| `failures.ts` | `EMPTY_FAILURES`, `isPersonAvailable`, `isConnectionActive`, `applyFailures` (returns a new Network) |
| `validation.ts` | `validateNetwork` returning `ValidationIssue` codes |
| `reachability.ts` | `multiSourceBFS` (sources = available coordinators; depth map; reachability null when no eligible), `communicationDepth` |
| `stressTest.ts` | `rankCriticalMembers(network, failures)` ranked by newly isolated, then drop, then id |
| `recovery.ts` | `evaluateCandidates`, `computeRecoveryPlan(network, scenarios, budget, candidateIds?)`, `summarizeResilience`, `applyRecoveryPlan` |
| `signalKit.ts` | `buildSignalKit`, `SIGNAL_KIT_LIMITATIONS` |
| `drills.ts` | `DRILLS`, `DRILL_STEPS`, `getDrill`, `runDrill`, `checkDiagnosis` |

`computeRecoveryPlan` normalises the budget to an integer in 0..500, evaluates candidates in ascending id order, and each round picks the feasible candidate with the largest summed reached-member gain across scenarios. Only a gain greater than 0 is accepted, so the first candidate in id order wins ties. It reports per-scenario outcomes, unrecoverable members (isolated even with all feasible candidates active) and average and worst Reachability.

### Stores (`src/store/`)

| Store | Role |
|-------|------|
| `networkStore.ts` | `original` Network, `failures`, `backupBudget`, selected scenario keys, revival history and base, project list and persistence actions (`initPersistence`, `saveCurrentProject`, `newProject`, `openProject`, `renameCurrentOrProject`, `removeProject`, `importProjectData`); `MAX_PEOPLE` 100, `MAX_CONNECTIONS` 500; hooks `useScanResult`, `useGraphStatus`, `useCriticalMembers`, `useRecoveryPlan`, `useSignalKit`, `useValidation`, `useRevivalView` |
| `revivalScenarios.ts` | `buildScenarioOptions` (current, channel outages, person outages), `pickScenarios` |
| `graphStatus.ts` | `computeGraphStatus` (coordinator, reached, isolated, unavailable), counts, summary text |
| `drillStore.ts` | Drill selection, step and budget (default 2), `useDrillReport` |
| `demoStore.ts` | Five-step demo state (start, next, back, exit) |

### Storage (`src/storage/`)

| Module | Role |
|--------|------|
| `db.ts` | `GhostLineDb` (Dexie, database `ghostline`, v1): `projects` (`id, updatedAt`) and `meta` (`key`) |
| `projectStorage.ts` | list, load, save, create, rename, delete projects; current project id; every read passes `ProjectSchema` and `validateNetwork`; failures log and return null/false/empty |
| `jsonIO.ts` | `exportProject`, `exportFileName`, `parseImport`, `readFileText`; 1 MB limit |
| `autosave.ts` | `startAutosave` with 800 ms debounce, skipped while `hydrating` |

### PWA (`src/pwa/`, `public/`)

`registerServiceWorker` registers `/sw.js` in production. `vite.config.ts` generates the worker from `src/pwa/sw.js` and embeds the same versioned file list it emits as `sw-manifest.json`. A worker precaches its shell in `ghostline-build-` and waits for the previous worker's clients to close before activating. It serves `/index.html` for offline navigation, caches same-origin assets, and removes older `ghostline-build-` and legacy `ghostline-shell-` caches after activation. `useOnlineStatus` feeds `ConnectionStatus`.

### UI (`src/pages/`, `src/components/`)

`App.tsx` switches between pages inside `AppShell` with `DemoGuide`: `CommandCenterPage`, `ProjectsPage`, `NetworkBuilderPage`, `GhostScanPage`, `RevivalEnginePage`, `LastSignalKitPage`, `DrillPage`. Supporting components: `NetworkGraph`, `PersonNode`, `NodeInspector`, `GraphLegend`, `MetricsDashboard`, `RecoveryPanel`, `DrillPanel`, `PrintView`, and common primitives.

## Data Models

Defined in `src/types/index.ts` and validated in `src/schemas/index.ts`.

```typescript
type ChannelType = 'Phone' | 'SMS' | 'Email' | 'Radio'
interface Person { id; name; role: 'coordinator' | 'member'; available: boolean; position: {x; y} }
interface Connection { id; from; to; channel: ChannelType; isBackup: boolean }
interface Network { id; name; people: Person[]; connections: Connection[] }
interface FailureScenario { unavailablePersonIds: string[]; failedChannels: ChannelType[]; failedConnectionIds: string[] }
interface ReachabilityResult { sources; reached; isolated; depth; eligibleCount; reachedCount; reachability: number | null }
interface LabeledScenario { id; label; failures: FailureScenario }
interface RecoveryPlan { budget; steps; rejected; feasibleCandidateIds; outcomes; baseline; recovered; stopReason }
interface Project { id; name; network; failures; backupBudget; createdAt; updatedAt }
interface ExportFile { format: 'ghostline-network'; version: 1; exportedAt; project: ProjectData }
```

Schema limits: 100 people, 500 connections, project name 1..100 characters after trim, budget integer 0..500, strict export objects. Sample scenarios (`src/scenarios/index.ts`): `small-school` (10), `college-department` (20), `district-mutual-aid` (40).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. Properties bridge human-readable specifications and machine-verifiable guarantees.*

### Property 1: Reachability bounds and partition

For any Network and FailureScenario, reached and isolated are disjoint, together equal the Eligible_Members, and reachability is null or in [0, 1].

**Validates: Requirements 2.5, 2.6**

### Property 2: BFS completeness

For any Network and FailureScenario, the reached set equals the set found by a naive reference traversal over active Connections.

**Validates: Requirements 2.1, 2.2, 2.4**

### Property 3: Depth consistency

For any reached Person, depth is one more than the minimum depth of an active predecessor.

**Validates: Requirements 2.2**

### Property 4: Monotone failure

For any Network and failure sets F1 ⊆ F2, the reached count under F2 is at most the count under F1.

**Validates: Requirements 3.6**

### Property 5: Extra coordinator never hurts

For any Network, making another available Person a coordinator does not reduce the reachability of existing Eligible_Members.

**Validates: Requirements 2.1**

### Property 6: Purity and determinism

For any Network and FailureScenario, repeated calls give equal results and leave the inputs unchanged.

**Validates: Requirements 2.7, 3.4**

### Property 7: Criticality ranking invariants

For any Network, each drop is non-negative and the list is ordered by the documented tie-break.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 8: Recovery invariants

For any Network, scenarios, and budget, steps do not exceed the clamped budget, steps come from feasible backups, recovered reached counts are not below baseline, and repeated calls return equal plans.

**Validates: Requirements 5.2, 5.4, 5.9, 5.11**

### Property 9: Export round trip

For any valid project data, `parseImport(exportProject(data))` returns equivalent data.

**Validates: Requirements 8.6, 8.9**

## Error Handling

| Situation | Handling |
|-----------|----------|
| Person or Connection limit reached | Store action returns an error message; no change |
| Invalid Network | `validateNetwork` returns issues; project save rejected |
| Invalid stored Project | Log Zod or validation issues; return null; no throw |
| Invalid import file | `parseImport` returns up to 20 error messages; storage unchanged |
| IndexedDB failure | Log; return null, false or empty list |
| Rejected backup candidate | Listed in `RecoveryPlan.rejected` with a reason |
| Service worker precache failure | Install fails and the previous worker keeps serving its cached shell, if present |

## Testing Strategy

Vitest with jsdom; fast-check for properties (default 100+ runs); `fake-indexeddb` for storage.

- Unit tests (`tests/unit/`): graph, reachability, failures, validation, stressTest, recovery, signalKit, drills, scenarios, jsonIO, projectStorage, autosave, graphStatus, revivalScenarios, precache, serviceWorker, onlineStatus, and component tests (appShell, commandCenter, drillPanel, metricsDashboard, networkGraph, personNode, printView, revivalPage).
- Property tests (`tests/properties/`): reachability, stressTest, recovery, jsonIO, with shared `arbitraries.ts`.
- Not present: schema-only unit tests, simulator property tests, Playwright E2E.
- Engine tests do not import from `@/store` or `@/components`.
- Tag format: `// Feature: ghostline, Property: <title>`.
