# GhostLine

GhostLine is a Kiroween 2026 entry in the **Resurrection** category. It brings the school telephone tree back as a rehearsal tool. School and campus coordinators can see who loses contact when a route fails, compare backup routes, and print a fallback call sheet.

> **Simulation only.** GhostLine sends no real alerts, calls or messages. All sample data is fictional. Results are model outputs on the network you build, not guarantees of real-world outcomes.

## Try the 60-second demo

Run the [local app](#getting-started) or open [GhostLine on Vercel](https://ghost-line-peach.vercel.app/) after deploying this revision. Choose **Try Live Demo** to open the fictional College Department Cascade, a telephone tree with 20 people and two coordinators. The demo runs in a temporary workspace, so your saved project stays intact.

1. **Build.** See how the coordinators reach members of the tree.
2. **Break and scan.** Choose **Simulate SMS outage**. Reachability drops from 18 of 18 members to **8 of 18**. Ghost Scan names the 10 members who lost their route.
3. **Revive.** Three permitted backup routes restore contact to seven members, taking reachability from **44.4% to 83.3%**. Choose **Apply recommendations** to activate the routes. Use **Undo** to return to the outage baseline, then reapply the plan for the next step.
4. **Prepare.** Open the **Last Signal Kit** and choose **Print / Save as PDF** for the call-out routes, approved backups and rehearsal results.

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

Development: TypeScript (strict), Vite, Tailwind CSS (with PostCSS and Autoprefixer), Vitest, fast-check, Testing Library, ESLint and Playwright.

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
| `npm run test:e2e` | Build the production app and run browser tests |
| `npm run lint` | ESLint on `src` |

## Testing

`npm test` runs the unit, component and fast-check property tests. The property tests use a fixed seed and run 100 cases per property. Run `npx playwright install chromium` once and then `npm run test:e2e` to exercise the judge demo, print output, offline reload and mobile navigation. [Validation log](docs/validation.md)

## Project structure

```
src/engine/     pure graph, reachability, recovery, drills (no UI)
src/components/ reusable UI      src/pages/    screens
src/store/      Zustand state    src/storage/  IndexedDB, JSON import/export
src/schemas/    Zod schemas      src/scenarios/ fictional sample networks
src/pwa/        service worker helpers
tests/unit  tests/properties  tests/e2e
docs/           architecture, validation, Kiro usage
.kiro/          specs, steering, hooks
```

## Built with Kiro

- The [GhostLine specification](.kiro/specs/ghostline/) records requirements, design and the implementation checklist. The [correctness steering file](.kiro/steering/correctness.md) records the rules the simulator relies on, including directed reachability and recovery within a link budget.
- The [engine test hook](.kiro/hooks/engine-focused-tests.kiro.hook) runs focused checks when engine files change. The [task completion hook](.kiro/hooks/task-complete-checks.kiro.hook) runs type checking and the full test suite. [Kiro implementation notes](docs/kiro-usage.md)
- [Property-based tests](tests/properties/) check invariants across generated networks, including deterministic recommendations and recovery within the configured budget.

## Deployment (Vercel)

Static site; no backend. `vercel.json` sets the build (`npm run build`, output `dist`), an SPA rewrite, no-cache headers for `sw.js` and `sw-manifest.json`, immutable caching for `/assets/`, and basic security headers. Import the repository in Vercel and deploy; no environment variables are needed.

## Privacy

Everything stays in your browser (IndexedDB). There are no accounts, analytics or network calls for your data.

## Limitations

- Screen reader output and the OS-level PWA install prompt still need manual verification.
- No undo/redo for graph edits.
- No minimap. Zoom and fit use custom buttons.
- `npm audit --omit=dev` reports 0 vulnerabilities (Zod was upgraded to 4.6.7). `npm audit` still reports 13 dev-tooling findings (vite, esbuild, vitest, `@vitest/ui`, tinypool, `@typescript-eslint`, minimatch) whose fixes need major upgrades; they are not shipped in the static bundle. See [docs/validation.md](docs/validation.md).
- The reachability model is static; it does not model timing, call failures or human behavior.

## License

MIT. See [LICENSE](LICENSE).
