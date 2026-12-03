---
inclusion: always
---

# Project Structure

```
GhostLine/
├── .kiro/
│   ├── specs/ghostline/        requirements.md, design.md, tasks.md
│   ├── steering/               product.md, tech.md, structure.md, correctness.md
│   └── hooks/
├── public/
│   ├── icons/                  favicon.svg and app icons
│   └── scenarios/              static scenario JSON files (optional)
├── src/
│   ├── components/
│   │   ├── graph/              GraphCanvas, GraphToolbar, NodeInspector
│   │   ├── simulation/         SimulationPanel
│   │   ├── metrics/            MetricsDashboard, CriticalityList
│   │   └── common/             Button, Badge, Panel (shared primitives)
│   ├── pages/                  EditorPage (and future pages)
│   ├── engine/                 Pure TS — graph.ts, simulator.ts, criticality.ts,
│   │                           optimizer.ts, metrics.ts
│   ├── store/                  graphStore, simulationStore, scenarioStore
│   ├── storage/                scenarioStorage (localStorage I/O)
│   ├── schemas/                Zod validation schemas
│   ├── scenarios/              Built-in topology factories
│   ├── types/                  Shared TypeScript interfaces (index.ts)
│   ├── utils/                  format.ts, color.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── tests/
│   ├── unit/                   Vitest unit tests (*.test.ts)
│   ├── properties/             fast-check property tests (*.properties.test.ts)
│   └── e2e/                    Playwright tests (*.spec.ts)
├── docs/
│   ├── architecture.md
│   ├── validation.md
│   └── kiro-usage.md
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── tailwind.config.js
├── postcss.config.js
└── .eslintrc.cjs
```

## Key rules
- New engine logic goes in `src/engine/`. Never put algorithms in components or stores.
- New shared UI primitives go in `src/components/common/`.
- New Zod schemas go in `src/schemas/index.ts`.
- New types go in `src/types/index.ts`.
- Tests mirror the source path: `src/engine/graph.ts` → `tests/unit/graph.test.ts`.
# Repository Rules

- src/engine: pure graph and simulation algorithms.
- src/components: reusable UI.
- src/pages: screen-level components.
- src/store: application state.
- src/storage: persistence.
- src/schemas: validated data formats.
- src/scenarios: synthetic datasets.
- tests/unit: deterministic tests.
- tests/properties: invariant tests.
- tests/e2e: browser workflows.
- docs/kiro-usage.md: factual development evidence.
- Keep .kiro in the public repository.
- Never ignore .kiro or its subfolders.
- Update only the files relevant to the current task.