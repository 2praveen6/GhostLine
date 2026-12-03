# Using Kiro with GhostLine

## Spec

The active spec lives at `.kiro/specs/ghostline/`. It has three files:

| File | Purpose |
|---|---|
| `requirements.md` | Functional and non-functional requirements (source of truth for *what* to build) |
| `design.md` | Architecture decisions and module responsibilities (source of truth for *how*) |
| `tasks.md` | Ordered implementation checklist; tick items as they are completed |

When adding a feature, update `requirements.md` first, then `design.md`, then implement, then tick `tasks.md`.

## Steering files

Four always-on steering files inject context into every Kiro session:

| File | Injects |
|---|---|
| `product.md` | What GhostLine is, who uses it, design principles, out-of-scope items |
| `tech.md` | Stack, naming conventions, immutability rules, CSS rules |
| `structure.md` | Directory map and rules for where new files go |
| `correctness.md` | Algorithm correctness requirements, validation rules, test requirements |

## Common Kiro tasks

### Add a new engine function
1. Add the type to `src/types/index.ts` if needed.
2. Implement in the appropriate `src/engine/*.ts` file.
3. Add a unit test in `tests/unit/`.
4. If the function has non-trivial invariants, add a property test in `tests/properties/`.

### Add a new UI component
1. Place shared primitives in `src/components/common/`.
2. Place domain-specific components in the matching subdirectory (`graph/`, `simulation/`, `metrics/`).
3. The component reads from a Zustand store; it does not call engine functions directly.

### Add a new scenario
Add a factory function to `src/scenarios/index.ts` and register it in `BUILT_IN_SCENARIOS`.

### Run tests
```bash
npm run test          # unit + property (single run)
npm run test:e2e      # Playwright (requires dev server running)
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint
```
