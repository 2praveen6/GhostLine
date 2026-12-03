---
inclusion: always
---

# Correctness Rules

## Graph algorithms
- BFS and DFS implementations must visit every reachable node exactly once.
- Betweenness centrality uses Brandes' algorithm exactly — no shortcuts.
- Bridge detection uses Tarjan's DFS with discovery time and low-link values.
- Normalisation denominators must guard against division by zero (n ≤ 1 or n ≤ 2 cases).

## Simulation
- Cascade depth is bounded at `maxDepth = 10` to prevent infinite loops on cyclic graphs.
- `computeResult` must reflect the graph state *after* all failures are applied, not before.
- Connectivity is computed as the fraction of ordered node-pairs (u, v) where v is reachable from u.

## Immutability invariant
Every engine function must satisfy: given the same input, it produces the same output and does not modify its arguments. Verify with property tests when in doubt.

## Validation
- All data crossing the localStorage boundary is parsed with `ScenarioSchema.safeParse`.
- A parse failure must log the Zod error and return `null` / empty — never throw to the UI.

## Test requirements
- Every new engine function gets at least one unit test covering the happy path and one covering an edge case (empty graph, single node, fully-connected graph).
- Property tests must run at least 100 examples (fast-check default).
- No test may import from `@/store` or `@/components` — engine tests are pure.

# Correctness Rules

- Reachability uses valid directed connections.
- Failed people cannot forward messages.
- Failed channels and links cannot be traversed.
- Backup links must be explicitly permitted.
- Do not create duplicate or self-loop connections.
- Do not mutate the original network during simulation.
- Recovery must respect the selected link budget.
- Identical inputs produce identical results.
- Reachability must remain between 0 and 100 percent.
- Zero available people returns N/A, not 100 percent.
- Recovery never reduces reachability in the static model.
- Validate external data before storing it.
- Test normal, boundary and failure cases.