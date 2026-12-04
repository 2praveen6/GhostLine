# GhostLine

GhostLine is a Kiroween 2026 entry in the **Resurrection** category. It revives the school telephone tree: model who calls whom, break it, see who goes unreached, and plan a stronger one.

> **Simulation only.** GhostLine sends no real alerts, calls or messages. All sample data is fictional. Results are model outputs on the network you build, not guarantees of real-world outcomes.

## Features

- **Command Center** with a 60-second guided demo.
- **Network Builder**: editable graph of people and directed connections (React Flow).
- **Ghost Scan**: apply failures and rank which people or links hurt reachability most.
- **Revival Engine**: add backup links within a chosen link budget. The original network is preserved.
- **Projects and JSON**: save projects in the browser, export and import validated JSON.
- **Offline PWA**: service worker precaches the app shell.
- **Last Signal Kit**: printable fallback call sheet.
- **Drills**: practice scenarios on the current network.

## Tech stack

Runtime: React 18, React DOM, reactflow 11, Zustand, Zod 4, Dexie (IndexedDB).

Development: TypeScript (strict), Vite, Tailwind CSS (with PostCSS and Autoprefixer), Vitest, fast-check, fake-indexeddb, Testing Library, jsdom, ESLint. `@playwright/test` is listed but not installed or used.

## Getting started

```bash
npm install
npm run dev
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the built app |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run all Vitest tests once |
| `npm run lint` | ESLint on `src` |

## Testing

`npm test`: **32 test files, 280 tests passing** (unit, component and fast-check property tests; property tests use `seed: 42`, 100 runs each). Details in [docs/validation.md](docs/validation.md).

## Project structure

```
src/engine/     pure graph, reachability, recovery, drills (no UI)
src/components/ reusable UI      src/pages/    screens
src/store/      Zustand state    src/storage/  IndexedDB, JSON import/export
src/schemas/    Zod schemas      src/scenarios/ fictional sample networks
src/pwa/        service worker helpers
tests/unit  tests/properties
docs/           architecture, validation, Kiro usage
.kiro/          specs, steering, hooks
```

## Built with Kiro

The `.kiro/` folder is part of the repository: the `ghostline` spec (requirements, design, tasks), 4 steering files (product, tech, structure, correctness) and 2 hooks (engine-focused tests, task-complete checks). See [docs/kiro-usage.md](docs/kiro-usage.md).

## Deployment (Vercel)

Static site; no backend. `vercel.json` sets the build (`npm run build`, output `dist`), an SPA rewrite, no-cache headers for `sw.js` and `sw-manifest.json`, immutable caching for `/assets/`, and basic security headers. Import the repository in Vercel and deploy; no environment variables are needed.

## Privacy

Everything stays in your browser (IndexedDB). There are no accounts, analytics or network calls for your data.

## Limitations

- No Playwright or E2E tests, and no real-browser verification of PWA install/offline, print output, node dragging or screen readers.
- UI tests run in jsdom only.
- No undo/redo for graph edits.
- No minimap. Zoom and fit use custom buttons.
- `npm audit --omit=dev` reports 0 vulnerabilities (Zod was upgraded to 4.6.7). `npm audit` still reports 13 dev-tooling findings (vite, esbuild, vitest, `@vitest/ui`, tinypool, `@typescript-eslint`, minimatch) whose fixes need major upgrades; they are not shipped in the static bundle. See [docs/validation.md](docs/validation.md).
- The reachability model is static; it does not model timing, call failures or human behavior.

## License

MIT. See [LICENSE](LICENSE).
