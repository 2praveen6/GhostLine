# GhostLine

**Network topology simulation and criticality analysis tool.**

GhostLine lets you model infrastructure networks as graphs, simulate failures (nodes, edges, cascades), and surface the most critical paths and components before they cause outages.

## Features

- Interactive graph editor — add, remove, and configure nodes and edges
- Failure simulation — single-node, single-edge, and cascading failure modes
- Criticality scoring — betweenness, degree, and custom-weight heuristics
- Optimization suggestions — redundancy and rerouting recommendations
- Scenario management — save, load, and diff named scenarios
- Metrics dashboard — live connectivity, latency, and resilience indicators

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Project Structure

```
src/
  components/   React UI components
  engine/       Pure TS graph, simulation, criticality, optimizer, metrics
  pages/        Top-level route pages
  store/        Zustand state slices
  storage/      Persistence (localStorage / file I/O)
  schemas/      Zod validation schemas
  scenarios/    Built-in scenario definitions
  types/        Shared TypeScript types
  utils/        Pure utility helpers
tests/
  unit/         Vitest unit tests
  properties/   fast-check property tests
  e2e/          Playwright end-to-end tests
docs/           Architecture and validation notes
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run test` | Run unit + property tests once |
| `npm run test:e2e` | Run Playwright tests |
| `npm run typecheck` | TypeScript type check |
| `npm run lint` | ESLint |

## License

MIT
