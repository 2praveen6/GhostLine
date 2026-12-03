# Architecture

## Layers

```
┌─────────────────────────────────────────────────┐
│  Pages  (EditorPage, …)                         │
│  Components  (GraphCanvas, SimulationPanel, …)  │
├─────────────────────────────────────────────────┤
│  Stores  (graphStore, simulationStore, …)       │
│  Storage  (scenarioStorage → localStorage)      │
├─────────────────────────────────────────────────┤
│  Engine  (graph, simulator, criticality, …)     │  ← pure TypeScript, no React
├─────────────────────────────────────────────────┤
│  Types / Schemas  (types/index.ts, schemas/)    │
└─────────────────────────────────────────────────┘
```

Each layer depends only on layers below it. The engine layer has zero dependencies on React, Zustand, or any browser API.

## Data flow

```
User gesture
  │
  ▼
React component (e.g. GraphToolbar)
  │  calls store action
  ▼
Zustand store (e.g. graphStore.addNode)
  │  calls pure engine function
  ▼
Engine function (e.g. createNode)
  │  returns new Graph
  ▼
Zustand sets new state
  │
  ▼
React re-renders (GraphCanvas, MetricsDashboard, …)
```

## Engine modules

| Module | Responsibility | Key algorithms |
|---|---|---|
| `graph.ts` | Graph CRUD, traversal | BFS, adjacency list |
| `simulator.ts` | Failure application, result computation | BFS connectivity, cascade propagation |
| `criticality.ts` | Node and edge importance scores | Brandes betweenness, Tarjan bridges |
| `metrics.ts` | Aggregate network statistics | All-pairs BFS, density |
| `optimizer.ts` | Resilience suggestions | Bridge set, degree check |

## State modules

| Store | Owns |
|---|---|
| `graphStore` | Current `Graph`, undo/redo history |
| `simulationStore` | Active `SimulationResult`, mode, target |
| `scenarioStore` | In-memory scenario list, active scenario id |

## Persistence

Scenarios are serialised as `Record<id, Scenario>` JSON in `localStorage['ghostline:scenarios']`. All reads are validated with Zod before use.

## React Flow integration

`GraphCanvas` converts `Graph` → React Flow `Node[]` / `Edge[]` on each render. Node positions are managed locally by React Flow; they are not stored in `graphStore` in v1 (future work).
