import type { TelephoneTree } from '@/types'

// ─── Directed adjacency map ───────────────────────────────────────────────────

/**
 * Build a directed adjacency map from non-failed links between non-failed persons.
 * Only forward (source → target) edges are included, preserving the directed nature
 * of the telephone tree.
 */
function buildDirectedAdjacency(tree: TelephoneTree): Map<string, string[]> {
  const adj = new Map<string, string[]>()

  // Seed every non-failed person with an empty neighbour list
  for (const person of tree.persons) {
    if (!person.failed) {
      adj.set(person.id, [])
    }
  }

  // Add directed edges for non-failed links whose endpoints are both active
  for (const link of tree.links) {
    if (link.failed) continue
    if (!adj.has(link.source) || !adj.has(link.target)) continue
    adj.get(link.source)!.push(link.target)
  }

  return adj
}

// ─── Multi-source BFS ─────────────────────────────────────────────────────────

/**
 * Run multi-source BFS over directed active links starting from the given source IDs.
 *
 * Seeds the queue with every source that exists in the tree and is not failed,
 * then follows directed edges (source → target). Returns the set of reached
 * person IDs **excluding the sources themselves** (per the reachability denominator
 * definition in the design spec §4.1).
 *
 * CP-2B: Every person reachable via a directed path from any source appears in
 * the result; no unreachable person appears.
 * CP-2A: Adding a source never decreases the returned set.
 */
export function multisourceBFS(tree: TelephoneTree, sources: Set<string>): Set<string> {
  const adj = buildDirectedAdjacency(tree)

  // Seed from non-failed sources that actually exist in the tree
  const queue: string[] = []
  const visited = new Set<string>()

  for (const sourceId of sources) {
    if (adj.has(sourceId)) {
      if (!visited.has(sourceId)) {
        visited.add(sourceId)
        queue.push(sourceId)
      }
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!
    for (const neighbour of adj.get(current) ?? []) {
      if (!visited.has(neighbour)) {
        visited.add(neighbour)
        queue.push(neighbour)
      }
    }
  }

  // Exclude sources from the result — reachability measures persons reached
  // beyond the sources themselves.
  for (const sourceId of sources) {
    visited.delete(sourceId)
  }

  return visited
}

// ─── Reachability fraction ────────────────────────────────────────────────────

/**
 * Compute the fraction of non-Source, non-failed persons reached from the sources.
 *
 * - Returns 0 when sources is empty.
 * - Returns 1 when all non-source non-failed persons count is 0 (vacuously true).
 * - Otherwise: reached / denominator, rounded to 4 decimal places.
 *
 * CP-2C: Return value ∈ [0, 1] for all inputs.
 */
export function computeReachability(tree: TelephoneTree, sources: Set<string>): number {
  if (sources.size === 0) return 0

  const reached = multisourceBFS(tree, sources)

  // Denominator: non-source, non-failed persons
  const nonSourceNonFailed = tree.persons.filter(
    (p) => !p.failed && !sources.has(p.id)
  )
  const denominator = nonSourceNonFailed.length

  if (denominator === 0) return 1

  // Count how many non-source non-failed persons were reached
  const reachedNonSource = nonSourceNonFailed.filter((p) => reached.has(p.id)).length

  const raw = reachedNonSource / denominator
  return Math.round(raw * 10000) / 10000
}
