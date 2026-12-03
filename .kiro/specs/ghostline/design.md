# Design Document: GhostLine

## Overview

GhostLine is a browser-only emergency communication planning tool for schools and
colleges. Users build a directed telephone-tree graph, simulate failures on an
isolated copy of that graph, run a stress test to find critical people, and get
greedy recovery suggestions — all without a backend. Every computation runs in pure
TypeScript in the browser; state is managed by Zustand; data persists to IndexedDB.

---

## Architecture

```
┌────────────────────────────────────────────────────────┐
│  UI Layer                                              │
│  src/pages/   src/components/                          │
│  React 18 + React Flow + Tailwind CSS                  │
└───────────────────────┬────────────────────────────────┘
                        │ reads / dispatches actions
┌───────────────────────▼────────────────────────────────┐
│  State Layer                                           │
│  src/store/   Zustand + Immer                          │
│  treeStore  |  simulationStore  |  scenarioStore       │
└──────┬──────────────┬────────────────────┬─────────────┘
       │ calls        │ calls              │ calls
┌──────▼──────┐  ┌────▼────────────┐  ┌───▼─────────────┐
│  Engine     │  │  Engine         │  │  Storage Layer  │
│  src/engine/│  │  src/engine/    │  │  src/storage/   │
│  Pure TS,   │  │  simulator.ts   │  │  idb wrapper    │
│  no imports │  │  stressTest.ts  │  │  IndexedDB      │
│  from store │  │  recovery.ts    │  └───────┬─────────┘
│  or React   │  │  metrics.ts     │          │ parse/serialize
└─────────────┘  └─────────────────┘  ┌───────▼─────────┐
                                       │  Schema Layer   │
                                       │  src/schemas/   │
                                       │  Zod validators │
                                       └─────────────────┘
```

**Layer rules:**

- Engine modules (`src/engine/`) import only from `src/types/` and other engine
  modules. They never import from `src/store/`, `src/components/`, or `src/storage/`.
- Store modules (`src/store/`) call engine functions and storage functions; they
  never import from `src/components/` or `src/pages/`.
- Storage modules (`src/storage/`) import only from `src/schemas/` and `src/types/`.
- UI components read from stores and dispatch store actions; they never call engine
  functions or storage functions directly.
- Schema modules have no imports from the rest of the application.

---

## Data Models

```typescript
// ─── Primitives ───────────────────────────────────────────────────────────────

export type ChannelType = 'Phone' | 'SMS' | 'Email' | 'Radio'

export interface Person {
  id: string            // UUID, assigned on creation
  label: string         // display name, e.g. "Person 1"
  failed: boolean       // true when explicitly failed in a simulation
  isSource: boolean     // true when designated as a notification origin
  position: { x: number; y: number }  // React Flow canvas position
}

export interface Link {
  id: string
  source: string        // Person id
  target: string        // Person id (directed: source → target)
  channel: ChannelType
  failed: boolean
  isBackup: boolean     // true when nominated as a BackupLink candidate
}

// ─── Graph ────────────────────────────────────────────────────────────────────

export interface TelephoneTree {
  id: string
  name: string
  persons: Person[]
  links: Link[]
  backupCandidateIds: string[]  // Link ids approved as backup candidates
  createdAt: string   // ISO-8601
  updatedAt: string   // ISO-8601
}

// ─── Scenario (persisted unit) ────────────────────────────────────────────────

export interface Scenario {
  id: string
  name: string
  description: string
  tree: TelephoneTree
  savedAt: string     // ISO-8601
}

// ─── Simulation outputs ───────────────────────────────────────────────────────

export interface FailureLogEntry {
  entityId: string
  entityType: 'person' | 'link'
  timestamp: string   // ISO-8601
}

export interface SimulationResult {
  reachable: Set<string>       // Person ids reached by BFS
  isolated: string[]           // Person ids with no active in/out links
  componentCount: number
  connectivity: number         // fraction of ordered pairs (u,v) where v reachable from u
  failureLog: FailureLogEntry[]
  metrics: TreeMetrics
}

// ─── Metrics ─────────────────────────────────────────────────────────────────

export interface TreeMetrics {
  reachability: number         // [0,1], four decimal places
  personCount: number          // non-failed persons
  linkCount: number            // non-failed links
  componentCount: number       // weakly-connected components
  isolatedCount: number        // persons with no active in/out links
  resilienceScore: number      // 0.7×reachability + 0.3×(1−isolatedFraction)
}

// ─── Stress test ─────────────────────────────────────────────────────────────

export interface StressTestEntry {
  personId: string
  label: string
  criticalityScore: number    // baseline reachability − reachability without this person
}

// ─── Recovery ─────────────────────────────────────────────────────────────────

export interface RecoveryStep {
  linkId: string
  marginalGain: number        // [0,1]
}

export interface RecoveryPlan {
  steps: RecoveryStep[]
  projectedReachability: number
  reason: string | null       // "no improvement available" when steps is empty; null otherwise
}
```

---

## 3. Zod Schemas (`src/schemas/index.ts`)

| Schema name           | Validates                 | Notes                                                      |
|-----------------------|---------------------------|------------------------------------------------------------|
| `ChannelTypeSchema`   | `ChannelType`             | `z.enum(['Phone','SMS','Email','Radio'])`                  |
| `PersonSchema`        | `Person`                  | `position` defaults to `{x:0,y:0}`; `failed`/`isSource` default `false` |
| `LinkSchema`          | `Link`                    | `failed`/`isBackup` default `false`; validates channel enum |
| `TelephoneTreeSchema` | `TelephoneTree`           | `backupCandidateIds` defaults to `[]`                      |
| `ScenarioSchema`      | `Scenario`                | `savedAt` validated as ISO-8601 datetime; used as the boundary schema for all IndexedDB reads and JSON imports — supports CP-8A round-trip |
| `FailureLogEntrySchema` | `FailureLogEntry`       | `entityType` is `z.enum(['person','link'])`                |

**CP-8A round-trip guarantee:** `ScenarioSchema.parse(JSON.parse(JSON.stringify(scenario)))` must yield a structurally equivalent `Scenario` for every valid input. The schema uses no `.transform()` calls that would alter field values; it only adds defaults for absent optional fields.

---

## 4. Engine Modules

All engine functions are pure: same input → same output, no argument mutation, no
side effects. Every function may be called from a Web Worker in the future without
modification.

### 4.1 `src/engine/reachability.ts`

```
function multisourceBFS(tree: TelephoneTree, sources: Set<string>): Set<string>
function computeReachability(tree: TelephoneTree, sources: Set<string>): number
```

**`multisourceBFS`** builds an adjacency map of active, non-failed links between
non-failed persons. It seeds a queue with every source id present in the tree and
not failed, then runs BFS, visiting each reachable person exactly once. It returns
the set of reached person ids (excluding sources themselves per the reachability
denominator definition).

**`computeReachability`** calls `multisourceBFS`, counts non-Source non-failed
persons in the denominator, and returns `reached / denominator` rounded to four
decimal places. Guards: if sources is empty → 0; if denominator is 0 → 1.

**Correctness properties covered:**

- **CP-2A (Monotone coverage):** Adding a source never decreases the BFS frontier.
- **CP-2B (BFS completeness):** Every person reachable via a directed path from any
  source appears in the result; no unreachable person appears.
- **CP-2C (Range):** Return value ∈ [0, 1] for all inputs.

### 4.2 `src/engine/simulator.ts`

```
function applyFailures(
  tree: TelephoneTree,
  failures: { personIds: string[]; linkIds: string[]; channels: ChannelType[] }
): TelephoneTree

function computeSimulationResult(
  tree: TelephoneTree,
  sources: Set<string>,
  failures: { personIds: string[]; linkIds: string[]; channels: ChannelType[] }
): SimulationResult
```

**`applyFailures`** begins with a structural deep clone of `tree` (spread of top-level
fields, new arrays, new person/link objects). It then sets `failed = true` on the
cloned persons and links matching the requested ids and channels. Unknown ids are
silently skipped. It never touches the input `tree`. Returns the mutated clone.

**`computeSimulationResult`** calls `applyFailures` to get a `SimulatedTree`,
builds the `failureLog` (one entry per newly-failed entity, capped at 1 000),
calls `multisourceBFS` for reachability, counts components (undirected BFS over
active persons), counts isolated persons (no active in-degree and no active
out-degree), and assembles `SimulationResult` including a `TreeMetrics` block.

**Correctness properties covered:**

- **CP-3A (Immutability):** `applyFailures` only writes to the deep clone; the
  original `tree` argument is never touched.
- **CP-3B (Monotone failure):** Applying a superset of failures to the same original
  can only reduce or maintain the BFS-reachable set.

### 4.3 `src/engine/stressTest.ts`

```
function runStressTest(tree: TelephoneTree, sources: Set<string>): StressTestEntry[]
```

Computes `baselineReachability = computeReachability(tree, sources)`. Then, for
each non-failed, non-Source person `p`, clones the tree, sets `p.failed = true` in
the clone, computes `reachabilityWithout = computeReachability(clone, sources)`,
and records `criticalityScore = baselineReachability − reachabilityWithout`.

Result is sorted descending by `criticalityScore`; ties broken by `personId`
ascending lexicographically. If no eligible persons exist, returns `[]`.

**Complexity:** O(n × BFS) = O(n²) for n ≤ 100 persons, which is acceptable.

**Correctness properties covered:**

- **CP-4A (Non-negativity):** `criticalityScore ≥ 0` for every entry (removing a
  person can only lower or maintain reachability, never raise it).
- **CP-4B (Bounded drop):** `criticalityScore ≤ baselineReachability` for every
  entry.

### 4.4 `src/engine/recovery.ts`

```
function computeRecoveryPlan(
  simulatedTree: TelephoneTree,
  sources: Set<string>,
  candidateIds: string[],
  budget: number
): RecoveryPlan
```

Maintains a working copy of `simulatedTree`. Each iteration (up to `budget`):

1. For each remaining candidate, temporarily activate the link in the working copy,
   compute marginal reachability gain, then revert.
2. Pick the candidate with the highest gain; break ties lexicographically by link id.
3. If the best gain is 0 or below, stop and set `reason = "no improvement available"`.
4. Otherwise permanently activate that link in the working copy, record the step, and
   remove the candidate from the pool.

If `budget = 0`, returns immediately with an empty plan.

**Complexity:** O(budget × candidates × BFS) = O(k × 500 × n).

**Correctness properties covered:**

- **CP-5A (Feasibility):** Every step's `linkId` comes from `candidateIds`.
- **CP-5B (Budget compliance):** `steps.length ≤ budget`.
- **CP-5C (Monotone recovery):** `projectedReachability ≥` pre-recovery reachability.
- **CP-5D (Idempotence):** Deterministic — no randomness; same inputs always produce
  the same plan.

### 4.5 `src/engine/metrics.ts`

```
const REACHABILITY_WEIGHT = 0.7
const ISOLATION_WEIGHT = 0.3

function computeTreeMetrics(tree: TelephoneTree, sources: Set<string>): TreeMetrics
```

Computes all six metrics:

- `reachability` — from `computeReachability`.
- `personCount` — count of non-failed persons.
- `linkCount` — count of non-failed links.
- `componentCount` — undirected weakly-connected component count over active persons.
- `isolatedCount` — persons with zero active in-edges and zero active out-edges.
- `resilienceScore` — computed as:
  ```
  // ResilienceScore = REACHABILITY_WEIGHT × reachability
  //                + ISOLATION_WEIGHT × (1 − isolatedFraction)
  // where isolatedFraction = isolatedCount / max(personCount, 1)
  const isolatedFraction = isolatedCount / Math.max(personCount, 1)
  const raw = REACHABILITY_WEIGHT * reachability + ISOLATION_WEIGHT * (1 - isolatedFraction)
  resilienceScore = Math.min(1, Math.max(0, raw))   // clamp to [0,1]
  ```

When `personCount = 0` the function returns all zeros without throwing.

**Correctness properties covered:**

- **CP-6A (Consistency):** When the SimulatedTree is a strict subset of the original's
  active nodes and links, its `resilienceScore ≤` original's.

---

## 5. State Layer

### 5.1 `treeStore` (`src/store/treeStore.ts`)

```typescript
interface TreeState {
  original:  TelephoneTree
  simulated: TelephoneTree      // deep clone of original before failures are applied
  sources:   Set<string>
  history:   TelephoneTree[]    // undo stack (max 100)
  future:    TelephoneTree[]    // redo stack (max 100)
}
```

**Actions:**

| Action | Description |
|--------|-------------|
| `addPerson(pos)` | Assigns unique id, default label "Person N"; enforces 100-person limit |
| `removePerson(id)` | Removes person and all incident links; removes from sources if present |
| `addLink(src, tgt, channel)` | Enforces no-duplicate, no-self-loop; enforces 500-link limit |
| `removeLink(id)` | Removes link; removes from backupCandidateIds if present |
| `editPerson(id, patch)` | Updates label; immediate store update |
| `editLink(id, patch)` | Updates channel; immediate store update |
| `setSource(id, active)` | Adds/removes from sources set |
| `markPersonFailed(id)` | Sets failed on simulated copy only via `applyFailures` |
| `undo()` | Pops head of history onto original; pushes current to future |
| `redo()` | Pops head of future onto original; pushes current to history |

**Invariant:** Every mutation pushes the pre-mutation `original` onto `history`
(capped at 100). The `simulated` tree is rebuilt from `original` by re-applying
the current `simulationStore.failures` on each tree mutation.

### 5.2 `simulationStore` (`src/store/simulationStore.ts`)

```typescript
interface SimulationState {
  failures:    { personIds: string[]; linkIds: string[]; channels: ChannelType[] }
  result:      SimulationResult | null
  stressResult: StressTestEntry[]
  recoveryPlan: RecoveryPlan | null
  linkBudget:  number
  running:     boolean          // true while stress test or recovery is computing
}
```

**Actions:** `addFailure`, `removeFailure`, `clearSimulation`, `runSimulation`,
`runStressTest`, `computeRecovery`.

`clearSimulation` resets `failures` to empty and sets `result = null`; the store
then triggers `treeStore` to rebuild `simulated` as a fresh clone of `original`.

### 5.3 `scenarioStore` (`src/store/scenarioStore.ts`)

```typescript
interface ScenarioState {
  list:     Scenario[]
  activeId: string | null
}
```

Thin wrapper — all persistence calls go through `scenarioStorage`. On load, re-validates via `ScenarioSchema.safeParse`. Built-in scenarios are injected at startup from `src/scenarios/index.ts` and have `isBuiltIn: true` (a UI-only flag not persisted to IndexedDB).

---

## 6. Storage Layer

### 6.1 `src/storage/scenarioStorage.ts`

- Database: `ghostline-db`, version 1.
- Object store: `scenarios`, keyPath `id`.

```typescript
listScenarios(): Promise<Scenario[]>
loadScenario(id: string): Promise<Scenario | null>
saveScenario(scenario: Scenario): Promise<void>
deleteScenario(id: string): Promise<void>
```

Every read path calls `ScenarioSchema.safeParse(raw)`. On parse failure, the
function logs the Zod error to `console.error` and returns `null` (never throws to
the UI).

### 6.2 `src/storage/jsonIO.ts`

```typescript
exportScenario(scenario: Scenario): string        // JSON.stringify with 2-space indent
importScenario(json: string): Scenario | null     // parses then SafeParses; null on failure
```

`importScenario` calls `JSON.parse` inside a try/catch, then passes the result to
`ScenarioSchema.safeParse`. Any failure returns `null` with an error logged.

The filename for export is derived as: `scenario.name.replace(/\s+/g, '-') + '.json'`.

---

## Components and Interfaces

```
App
└─ EditorPage                        (src/pages/EditorPage.tsx)
   ├─ GraphToolbar                   add person | undo | redo | scenarios menu | simulate | clear
   ├─ GraphCanvas                    React Flow; nodes=Persons, edges=Links
   │   └─ PersonNode                 custom RF node: label, failed badge, source badge
   ├─ RightSidebar
   │   ├─ SourceSelector             checkbox list of active Persons
   │   ├─ FailurePanel               mark persons / links / channels failed
   │   ├─ MetricsDashboard           two-column before/after TreeMetrics
   │   ├─ StressTestPanel            trigger button + top-10 CriticalityList
   │   ├─ RecoveryPanel              backup candidate picker, budget input, RecoveryPlan display
   │   └─ ScenarioManager           list saved/built-in scenarios; save, load, delete, rename, export, import
   └─ NotificationToast              error and warning messages (< 5 s auto-dismiss)
```

**Component rules:**

- `GraphCanvas` reads from `treeStore` and dispatches `treeStore` actions only.
- `MetricsDashboard` reads `TreeMetrics` from `simulationStore.result`; falls back
  to `computeTreeMetrics(original, sources)` when no simulation is active.
- `StressTestPanel` and `RecoveryPanel` read from `simulationStore` and dispatch
  `simulationStore` actions.
- `ScenarioManager` calls `scenarioStore` actions exclusively.
- No component calls engine functions directly.

---

## 8. Key Algorithms

### 8.1 Multi-Source BFS

```
function multisourceBFS(tree, sources):
  adj = build directed adjacency map of non-failed links between non-failed persons
  queue = [ s for s in sources if s exists in tree and not failed ]
  visited = new Set(queue)
  while queue is not empty:
    current = queue.dequeue()
    for each neighbour of current in adj:
      if neighbour not in visited:
        visited.add(neighbour)
        queue.enqueue(neighbour)
  return visited − sources          // sources themselves excluded from result set
```

### 8.2 Greedy Recovery Loop

```
function computeRecoveryPlan(simulatedTree, sources, candidateIds, budget):
  working = deepClone(simulatedTree)
  remaining = Set(candidateIds)
  steps = []
  baseReachability = computeReachability(working, sources)

  for i in 0..budget-1:
    bestGain = 0
    bestId = null
    for each id in remaining (sorted lexicographically for tie-break):
      activate link id in working (set failed=false, isBackup=false)
      gain = computeReachability(working, sources) − baseReachability
      deactivate link id (revert)
      if gain > bestGain or (gain == bestGain and id < bestId):
        bestGain = gain
        bestId = id
    if bestId == null or bestGain == 0:
      set reason = "no improvement available"
      break
    permanently activate bestId in working
    steps.append({ linkId: bestId, marginalGain: bestGain })
    baseReachability = computeReachability(working, sources)
    remaining.delete(bestId)

  return { steps, projectedReachability: baseReachability, reason: null if steps non-empty }
```

### 8.3 Stress Test Loop

```
function runStressTest(tree, sources):
  baseline = computeReachability(tree, sources)
  eligible = tree.persons.filter(p => !p.failed && !p.isSource && !sources.has(p.id))
  if eligible is empty: return []

  entries = []
  for each person p in eligible:
    clone = deepClone(tree)
    mark clone.persons[p.id].failed = true
    r = computeReachability(clone, sources)
    entries.append({ personId: p.id, label: p.label, criticalityScore: baseline − r })

  sort entries: descending by criticalityScore, then ascending by personId
  return entries
```

---

## 9. Separation of Concerns

The original `TelephoneTree` is owned exclusively by `treeStore.original` and is
treated as read-only outside that store. No engine function ever receives a reference
to the live original; instead, `treeStore` passes a snapshot (the already-cloned
`simulated` field, or a one-off clone created inside the store action) to any engine
call that might apply failures. `simulationStore` does not hold a pointer to
`treeStore.original`; when a simulation is requested, `treeStore` produces a fresh
deep clone and hands it to the engine. When `clearSimulation` fires, `treeStore`
discards its current `simulated` and rebuilds it as another deep clone of `original`,
ensuring that no failure state leaks back into the authoritative graph.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid
executions of a system — essentially, a formal statement about what the system should
do. Properties serve as the bridge between human-readable specifications and
machine-verifiable correctness guarantees.*

### Property 1: BFS range invariant

*For any* TelephoneTree and non-empty source set, `computeReachability` returns a
value in [0, 1].

**Validates: Requirements 2.3**

---

### Property 2: BFS completeness — no false positives or negatives

*For any* TelephoneTree and source set, every person id in the `multisourceBFS`
result is reachable by a directed path from at least one source through active links,
and every person reachable by such a path appears in the result.

**Validates: Requirements 2.2**

---

### Property 3: Monotone coverage

*For any* TelephoneTree, source set S, and additional source s′ ∉ S,
`computeReachability(tree, S ∪ {s′}) ≥ computeReachability(tree, S)`.

**Validates: Requirements 2.2**

---

### Property 4: Immutability of original tree

*For any* TelephoneTree T and failure specification F,
`applyFailures(T, F)` returns a new object whose structure may differ from T, while
T itself is structurally identical before and after the call (same persons, links,
and failed flags).

**Validates: Requirements 3.1, 3.2**

---

### Property 5: Channel failure applies to all matching links

*For any* TelephoneTree and channel type C, calling `applyFailures` with
`channels: [C]` results in a SimulatedTree where every link with `channel === C`
that was active before the call has `failed === true` in the returned tree.

**Validates: Requirements 3.3**

---

### Property 6: Simulation clear is a round-trip to the original

*For any* TelephoneTree T and failure specification F,
`clearSimulation(applyFailures(T, F))` yields a tree structurally equivalent to T.

**Validates: Requirements 3.7**

---

### Property 7: Monotone failure (Reachability never rises when more failures added)

*For any* SimulatedTree and two failure sets F₁ ⊆ F₂,
`computeReachability(applyFailures(T, F₂)) ≤ computeReachability(applyFailures(T, F₁))`.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

---

### Property 8: Criticality scores are non-negative and bounded by baseline

*For any* TelephoneTree and source set, every `criticalityScore` in the result of
`runStressTest` satisfies `0 ≤ criticalityScore ≤ baselineReachability`.

**Validates: Requirements 4.1, 4.3**

---

### Property 9: Recovery plan feasibility and budget compliance

*For any* SimulatedTree, source set, candidate list, and budget B, every link id in
the resulting `RecoveryPlan.steps` is a member of `candidateIds`, and
`steps.length ≤ B`.

**Validates: Requirements 5.2, 5.3**

---

### Property 10: Monotone recovery

*For any* SimulatedTree and recovery plan produced by `computeRecoveryPlan`,
`projectedReachability ≥` pre-recovery reachability of the SimulatedTree.

**Validates: Requirements 5.2**

---

### Property 11: Recovery idempotence

*For any* identical inputs (SimulatedTree, sources, candidateIds, budget),
`computeRecoveryPlan` produces the same `RecoveryPlan` on every invocation.

**Validates: Requirements 5.2**

---

### Property 12: ResilienceScore formula correctness and clamping

*For any* TelephoneTree and source set, the `resilienceScore` returned by
`computeTreeMetrics` equals
`clamp(0.7 × reachability + 0.3 × (1 − isolatedCount / max(personCount, 1)), 0, 1)`.

**Validates: Requirements 6.2, 6.6**

---

### Property 13: Scenario JSON round-trip

*For any* valid `Scenario` S, `importScenario(exportScenario(S))` returns a Scenario
structurally equivalent to S.

**Validates: Requirements 8.3, 8.4**

---

## Error Handling

| Situation | Handling |
|-----------|----------|
| Person limit reached (> 100) | Store action rejects; `NotificationToast` displays error |
| Link limit reached (> 500) | Store action rejects; `NotificationToast` displays error |
| Duplicate link in same direction | Store action rejects; `NotificationToast` displays error |
| Failed Source auto-removal | `treeStore.setSource` removes from sources set; reachability recomputed |
| Unknown id in failure request | `applyFailures` skips silently |
| `ScenarioSchema.safeParse` failure on IndexedDB read | Log to `console.error`; return `null`; render empty tree |
| JSON import parse failure | `NotificationToast` lists failing field paths; import rejected |
| Built-in scenario delete/rename attempt | `NotificationToast` displays "built-in scenarios cannot be modified" |
| Scenario name empty or > 100 chars | `NotificationToast` displays name constraint message |
| Soft 50-scenario limit reached | `NotificationToast` warns before each subsequent save; save still proceeds |
| Engine computes on graph with zero persons | Returns all-zero metrics without throwing |

---

## Testing Strategy

### Unit tests (`tests/unit/`)

Cover specific examples and edge cases for every engine function:

- `reachability.test.ts`: empty graph, single node, fully connected graph, disconnected
  components, sources-only graph, all-failed graph.
- `simulator.test.ts`: immutability (deep clone verification), channel-type failure,
  unknown-id tolerance, failure log capping at 1 000 entries.
- `stressTest.test.ts`: no eligible persons returns `[]`, single person, baseline with
  Sources only.
- `recovery.test.ts`: budget = 0 returns empty plan, no improvement returns reason,
  single candidate, budget exhaustion.
- `metrics.test.ts`: zero-person graph, ResilienceScore formula spot-checks, clamping.

### Property tests (`tests/properties/`)

Each property uses `fast-check` with the default 100 iterations minimum.

| Correctness Property | Test file | Test type | fast-check description |
|----------------------|-----------|-----------|------------------------|
| CP-2A Monotone coverage (Property 3) | `reachability.properties.test.ts` | property | `fc.property(arbTree, arbSources, arbExtraSource, ...)` — adding source never decreases reachability |
| CP-2B BFS completeness (Property 2) | `reachability.properties.test.ts` | property | `fc.property(arbTree, arbSources, ...)` — result ↔ directed reachability |
| CP-2C Range (Property 1) | `reachability.properties.test.ts` | property | `fc.property(arbTree, arbSources, ...)` — value in [0,1] |
| CP-3A Immutability (Property 4) | `simulator.properties.test.ts` | property | `fc.property(arbTree, arbFailures, ...)` — original unchanged |
| CP-3B Monotone failure (Property 7) | `simulator.properties.test.ts` | property | `fc.property(arbTree, arbF1, arbF2 superset, ...)` — reachability non-increasing |
| CP-4A/B Non-negativity & bounded (Property 8) | `stressTest.properties.test.ts` | property | `fc.property(arbTree, arbSources, ...)` — 0 ≤ score ≤ baseline |
| CP-5A Feasibility (Property 9) | `recovery.properties.test.ts` | property | `fc.property(arbTree, arbCandidates, arbBudget, ...)` — steps ⊆ candidates |
| CP-5B Budget compliance (Property 9) | `recovery.properties.test.ts` | property | same — steps.length ≤ budget |
| CP-5C Monotone recovery (Property 10) | `recovery.properties.test.ts` | property | `fc.property(...)` — projected ≥ pre-recovery |
| CP-5D Idempotence (Property 11) | `recovery.properties.test.ts` | property | `fc.property(...)` — two calls return identical plans |
| CP-6A ResilienceScore formula (Property 12) | `metrics.properties.test.ts` | property | `fc.property(arbTree, arbSources, ...)` — formula + clamping |
| CP-8A Round-trip (Property 13) | `jsonIO.properties.test.ts` | property | `fc.property(arbScenario, ...)` — import(export(S)) ≅ S |

**Tag format for each property test:**
```
// Feature: ghostline, Property N: <property title>
```
