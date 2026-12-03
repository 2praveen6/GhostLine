import type {
  TelephoneTree,
  Person,
  Link,
  SimulationResult,
  Failures,
  FailureLogEntry,
  TreeMetrics,
} from '@/types'
import { multisourceBFS, computeReachability } from './reachability'

// ─── Weights (must match design spec §4.5) ────────────────────────────────────

const REACHABILITY_WEIGHT = 0.7
const ISOLATION_WEIGHT = 0.3

// ─── Deep clone ───────────────────────────────────────────────────────────────

/**
 * Structurally deep-clone a TelephoneTree.
 * Spreads top-level fields and allocates new arrays + new person/link objects
 * so the returned tree shares no object references with the original.
 */
function deepCloneTree(tree: TelephoneTree): TelephoneTree {
  return {
    ...tree,
    persons: tree.persons.map((p): Person => ({ ...p, position: { ...p.position } })),
    links: tree.links.map((l): Link => ({ ...l })),
    backupCandidateIds: [...tree.backupCandidateIds],
  }
}

// ─── applyFailures ────────────────────────────────────────────────────────────

/**
 * Deep-clone `tree` and apply the requested failures to the clone.
 *
 * - Sets `failed = true` on persons matching `failures.personIds`.
 * - Sets `failed = true` on links matching `failures.linkIds`.
 * - Sets `failed = true` on all links whose `channel` matches any entry in
 *   `failures.channels`.
 * - Silently skips unknown IDs (R3.6 / CP-3A).
 * - NEVER mutates the input `tree` (CP-3A).
 *
 * Requirements: R3.1, R3.2, R3.3, R3.6
 */
export function applyFailures(tree: TelephoneTree, failures: Failures): TelephoneTree {
  const clone = deepCloneTree(tree)

  const failPersonIds = new Set(failures.personIds)
  const failLinkIds = new Set(failures.linkIds)
  const failChannels = new Set(failures.channels)

  for (const person of clone.persons) {
    if (failPersonIds.has(person.id)) {
      person.failed = true
    }
  }

  for (const link of clone.links) {
    if (failLinkIds.has(link.id) || failChannels.has(link.channel)) {
      link.failed = true
    }
  }

  return clone
}

// ─── Undirected adjacency for component counting ──────────────────────────────

/**
 * Build an undirected adjacency map over active (non-failed) persons via
 * active (non-failed) links. Used only for weakly-connected component counting.
 */
function buildUndirectedAdjacency(tree: TelephoneTree): Map<string, string[]> {
  const adj = new Map<string, string[]>()

  for (const person of tree.persons) {
    if (!person.failed) {
      adj.set(person.id, [])
    }
  }

  for (const link of tree.links) {
    if (link.failed) continue
    if (!adj.has(link.source) || !adj.has(link.target)) continue
    adj.get(link.source)!.push(link.target)
    adj.get(link.target)!.push(link.source)
  }

  return adj
}

/**
 * Count weakly-connected components over active persons (undirected BFS).
 */
function countWeakComponents(tree: TelephoneTree): number {
  const adj = buildUndirectedAdjacency(tree)
  const unvisited = new Set(adj.keys())
  let count = 0

  for (const start of unvisited) {
    if (!unvisited.has(start)) continue
    count++
    const queue: string[] = [start]
    unvisited.delete(start)
    while (queue.length > 0) {
      const cur = queue.shift()!
      for (const neighbour of adj.get(cur) ?? []) {
        if (unvisited.has(neighbour)) {
          unvisited.delete(neighbour)
          queue.push(neighbour)
        }
      }
    }
  }

  return count
}

// ─── Isolated person detection ────────────────────────────────────────────────

/**
 * Return IDs of active persons with no active in-edges AND no active out-edges.
 */
function findIsolatedPersonIds(tree: TelephoneTree): string[] {
  const activePersonIds = new Set(
    tree.persons.filter((p) => !p.failed).map((p) => p.id)
  )

  const inDegree = new Map<string, number>()
  const outDegree = new Map<string, number>()

  for (const id of activePersonIds) {
    inDegree.set(id, 0)
    outDegree.set(id, 0)
  }

  for (const link of tree.links) {
    if (link.failed) continue
    if (activePersonIds.has(link.source)) {
      outDegree.set(link.source, (outDegree.get(link.source) ?? 0) + 1)
    }
    if (activePersonIds.has(link.target)) {
      inDegree.set(link.target, (inDegree.get(link.target) ?? 0) + 1)
    }
  }

  const isolated: string[] = []
  for (const id of activePersonIds) {
    if ((inDegree.get(id) ?? 0) === 0 && (outDegree.get(id) ?? 0) === 0) {
      isolated.push(id)
    }
  }

  return isolated
}

// ─── Connectivity (directed pair reachability) ────────────────────────────────

/**
 * Compute the fraction of ordered pairs (u, v) where v is reachable from u
 * via directed active links over active persons.
 *
 * Returns 1 when there are ≤ 1 active persons (no pairs to check).
 */
function computeConnectivity(tree: TelephoneTree): number {
  const activePersons = tree.persons.filter((p) => !p.failed)
  const n = activePersons.length

  if (n <= 1) return n === 0 ? 0 : 1

  let reachablePairs = 0
  const totalPairs = n * (n - 1)

  for (const person of activePersons) {
    const sources = new Set([person.id])
    const reached = multisourceBFS(tree, sources)
    // reached includes the source itself; count only others
    reachablePairs += reached.size - 1
  }

  return reachablePairs / totalPairs
}

// ─── Inline TreeMetrics computation ──────────────────────────────────────────

/**
 * Compute TreeMetrics inline for the simulated tree.
 *
 * ResilienceScore formula (R6.2):
 *   isolatedFraction = isolatedCount / max(personCount, 1)
 *   resilienceScore  = clamp(0.7 × reachability + 0.3 × (1 − isolatedFraction), 0, 1)
 */
function computeInlineMetrics(
  simulatedTree: TelephoneTree,
  sources: Set<string>,
  reachability: number,
  componentCount: number,
  isolatedIds: string[]
): TreeMetrics {
  const personCount = simulatedTree.persons.filter((p) => !p.failed).length
  const linkCount = simulatedTree.links.filter((l) => !l.failed).length
  const isolatedCount = isolatedIds.length

  // ResilienceScore = REACHABILITY_WEIGHT × reachability
  //                + ISOLATION_WEIGHT × (1 − isolatedFraction)
  // where isolatedFraction = isolatedCount / max(personCount, 1)
  const isolatedFraction = isolatedCount / Math.max(personCount, 1)
  const raw = REACHABILITY_WEIGHT * reachability + ISOLATION_WEIGHT * (1 - isolatedFraction)
  const resilienceScore = Math.min(1, Math.max(0, raw))

  return {
    reachability,
    personCount,
    linkCount,
    componentCount,
    isolatedCount,
    resilienceScore,
  }
}

// ─── computeSimulationResult ──────────────────────────────────────────────────

/**
 * Apply failures to a deep clone of `tree`, then compute the full SimulationResult:
 *
 * - reachable:       Set of person IDs reached by multisourceBFS on the simulated tree.
 * - isolated:        Person IDs with no active in-edges AND no active out-edges.
 * - componentCount:  Weakly-connected components over active persons (undirected BFS).
 * - connectivity:    Fraction of ordered pairs (u, v) where v is reachable from u.
 * - failureLog:      One entry per newly-failed entity (capped at 1,000), ISO-8601 timestamps.
 * - metrics:         TreeMetrics computed inline.
 *
 * Requirements: R3.4, R3.5, R3.7
 * CP-3A: original tree is never mutated.
 * CP-3B: more failures → reachability can only decrease or stay the same.
 */
export function computeSimulationResult(
  tree: TelephoneTree,
  sources: Set<string>,
  failures: Failures
): SimulationResult {
  const simulatedTree = applyFailures(tree, failures)

  // ─── Build failure log ────────────────────────────────────────────────────
  // One entry per entity that is newly failed (was not failed before, is now failed).
  // Cap at 1,000 entries.
  const MAX_LOG_ENTRIES = 1000
  const failureLog: FailureLogEntry[] = []
  const timestamp = new Date().toISOString()

  // Track original failed state for diff
  const originalFailedPersonIds = new Set(tree.persons.filter((p) => p.failed).map((p) => p.id))
  const originalFailedLinkIds = new Set(tree.links.filter((l) => l.failed).map((l) => l.id))

  for (const person of simulatedTree.persons) {
    if (failureLog.length >= MAX_LOG_ENTRIES) break
    if (person.failed && !originalFailedPersonIds.has(person.id)) {
      failureLog.push({ entityId: person.id, entityType: 'person', timestamp })
    }
  }

  for (const link of simulatedTree.links) {
    if (failureLog.length >= MAX_LOG_ENTRIES) break
    if (link.failed && !originalFailedLinkIds.has(link.id)) {
      failureLog.push({ entityId: link.id, entityType: 'link', timestamp })
    }
  }

  // ─── BFS reachability ─────────────────────────────────────────────────────
  const reachable = multisourceBFS(simulatedTree, sources)
  const reachability = computeReachability(simulatedTree, sources)

  // ─── Component counting ───────────────────────────────────────────────────
  const componentCount = countWeakComponents(simulatedTree)

  // ─── Isolated persons ─────────────────────────────────────────────────────
  const isolatedIds = findIsolatedPersonIds(simulatedTree)

  // ─── Directed connectivity ────────────────────────────────────────────────
  const connectivity = computeConnectivity(simulatedTree)

  // ─── Metrics ──────────────────────────────────────────────────────────────
  const metrics = computeInlineMetrics(
    simulatedTree,
    sources,
    reachability,
    componentCount,
    isolatedIds
  )

  return {
    reachable,
    isolated: isolatedIds,
    componentCount,
    connectivity,
    failureLog,
    metrics,
  }
}
