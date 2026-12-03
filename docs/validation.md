# Validation Strategy

## Runtime validation boundary

The only place external data enters GhostLine is `scenarioStorage.ts` (localStorage reads and JSON imports). Every read goes through `ScenarioSchema.safeParse` before the data touches the rest of the app.

```
localStorage / JSON file
        │
        ▼
  ScenarioSchema.safeParse(raw)
        │
  ┌─────┴─────┐
success     failure
  │               │
  ▼               ▼
Scenario      log error,
object        return null
```

## Zod schemas (`src/schemas/index.ts`)

| Schema | Validates |
|---|---|
| `GraphNodeSchema` | id, label (non-empty), meta, failed flag |
| `GraphEdgeSchema` | id, source, target (non-empty), latency ≥ 0, bandwidth > 0 |
| `GraphSchema` | arrays of the above |
| `ScenarioSchema` | id, name (non-empty), description, graph, savedAt (ISO datetime) |

## Engine-layer validation

Engine functions do not validate inputs with Zod — that would couple them to a runtime dependency. Instead they rely on TypeScript types being correct at the call site. If an invalid value is passed (e.g. a negative latency), the behaviour is undefined — callers are responsible for sanitising before calling engine functions.

## UI-layer validation

Form inputs (node label, edge latency/bandwidth) are validated inline before dispatching store actions:
- Label: non-empty string.
- Latency: non-negative number.
- Bandwidth: positive number.

No Zod is used in the UI layer directly; simple guard clauses are sufficient.

## Property-test coverage

The `tests/properties/` suite uses fast-check to verify that engine functions hold their invariants (immutability, component partition, connectivity bounds) across randomly generated graphs. This catches edge cases that unit tests may miss (empty graphs, self-loops filtered out, fully-connected graphs).
