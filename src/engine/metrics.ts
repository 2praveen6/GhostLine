import type { Graph, NetworkMetrics, NodeId, TelephoneTree, TreeMetrics } from '@/types'
import { buildAdjacency, bfsReachable } from './graph'
import { computeReachability, multisourceBFS } from './reachability'

// ─── BFS shortest-path lengths ────────────────────────────────────────────────

function allPairsShortestPathLengths(graph: Graph): number[] {
  const adj = buildAdjacency(graph)
  const nodes = [...adj.keys()]
  const lengths: number[] = []

  for (const start of nodes) {
    const dist = new Map<NodeId, number>([[start, 0]])
    const queue = [start]
    while (queue.length > 0) {
      const v = queue.shift()!
      for (const w of adj.get(v) ?? []) {
        if (!dist.has(w)) {
          dist.set(w, dist.get(v)! + 1)
          queue.push(w)
        }
      }
    }
    for (const target of nodes) {
      if (target !== start) {
        if (dist.has(target)) {
          lengths.push(dist.get(target)!)
        }
      }
    }
  }

  return lengths
}

// ─── Metrics computation ──────────────────────────────────────────────────────

export function computeMetrics(graph: Graph): NetworkMetrics {
  const adj = buildAdjacency(graph)
  const activeNodes = [...adj.keys()]
  const activeEdges = graph.edges.filter((e) => !e.failed)

  const nodeCount = activeNodes.length
  const edgeCount = activeEdges.length

  const maxPossibleEdges = nodeCount * (nodeCount - 1) / 2
  const density = maxPossibleEdges > 0 ? edgeCount / maxPossibleEdges : 0

  const totalDegree = activeNodes.reduce((sum, id) => sum + (adj.get(id)?.length ?? 0), 0)
  const avgDegree = nodeCount > 0 ? totalDegree / nodeCount : 0

  const pathLengths = allPairsShortestPathLengths(graph)
  const avgPathLength =
    pathLengths.length > 0
      ? pathLengths.reduce((a, b) => a + b, 0) / pathLengths.length
      : Infinity

  // Connectivity: fraction of node pairs that are connected
  const totalPairs = nodeCount * (nodeCount - 1)
  const connectedPairs = pathLengths.length * 2 // bidirectional
  const connectivity = totalPairs > 0 ? connectedPairs / totalPairs : 1

  // Approximate algebraic connectivity via Fiedler-like estimate:
  // Use average degree - 2*sqrt(edgeCount) as a rough proxy
  const algebraicConnectivity =
    nodeCount > 1 ? Math.max(0, avgDegree - 2 * Math.sqrt(edgeCount) / nodeCount) : 0

  return {
    nodeCount,
    edgeCount,
    avgPathLength,
    connectivity,
    avgDegree,
    density,
    algebraicConnectivity,
  }
}

// ─── TelephoneTree metrics ─────────────────────────────────────────────────────

export const REACHABILITY_WEIGHT = 0.7
export const ISOLATION_WEIGHT = 0.3

/**
 * Compute all six TreeMetrics for a TelephoneTree.
 *
 * When personCount = 0 all fields return 0 without throwing.
 *
 * ResilienceScore formula:
 *   isolatedFraction = isolatedCount / max(personCount, 1)
 *   raw = REACHABILITY_WEIGHT * reachability + ISOLATION_WEIGHT * (1 − isolatedFraction)
 *   resilienceScore = clamp(raw, 0, 1)
 *
 * Isolated person = zero active in-edges AND zero active out-edges.
 * ComponentCount  = weakly-connected components of active persons (undirected BFS).
 */
export function computeTreeMetrics(
  tree: TelephoneTree,
  sources: Set<string>
): TreeMetrics {
  const activePersons = tree.persons.filter((p) => !p.failed)
  const personCount = activePersons.length

  // Guard: empty tree → all zeros
  if (personCount === 0) {
    return {
      reachability: 0,
      personCount: 0,
      linkCount: 0,
      componentCount: 0,
      isolatedCount: 0,
      resilienceScore: 0,
    }
  }

  const activeLinks = tree.links.filter((l) => !l.failed)
  const linkCount = activeLinks.length

  // Build sets for fast lookup
  const activePersonSet = new Set(activePersons.map((p) => p.id))

  // Directed in/out degree per active person (only active links between active persons)
  const inDegree = new Map<string, number>()
  const outDegree = new Map<string, number>()
  for (const id of activePersonSet) {
    inDegree.set(id, 0)
    outDegree.set(id, 0)
  }
  for (const link of activeLinks) {
    if (!activePersonSet.has(link.source) || !activePersonSet.has(link.target)) continue
    outDegree.set(link.source, (outDegree.get(link.source) ?? 0) + 1)
    inDegree.set(link.target, (inDegree.get(link.target) ?? 0) + 1)
  }

  // Isolated persons: no active in-edges AND no active out-edges
  let isolatedCount = 0
  for (const id of activePersonSet) {
    if ((inDegree.get(id) ?? 0) === 0 && (outDegree.get(id) ?? 0) === 0) {
      isolatedCount++
    }
  }

  // Weakly-connected component count: undirected BFS over active persons
  // Build undirected adjacency from active links
  const undirAdj = new Map<string, string[]>()
  for (const id of activePersonSet) {
    undirAdj.set(id, [])
  }
  for (const link of activeLinks) {
    if (!activePersonSet.has(link.source) || !activePersonSet.has(link.target)) continue
    undirAdj.get(link.source)!.push(link.target)
    undirAdj.get(link.target)!.push(link.source)
  }

  const unvisited = new Set(activePersonSet)
  let componentCount = 0
  for (const start of unvisited) {
    if (!unvisited.has(start)) continue
    componentCount++
    const queue = [start]
    unvisited.delete(start)
    while (queue.length > 0) {
      const current = queue.shift()!
      for (const neighbor of undirAdj.get(current) ?? []) {
        if (unvisited.has(neighbor)) {
          unvisited.delete(neighbor)
          queue.push(neighbor)
        }
      }
    }
  }

  // Reachability via the existing engine function
  const reachability = computeReachability(tree, sources)

  // ResilienceScore = REACHABILITY_WEIGHT × reachability
  //                 + ISOLATION_WEIGHT × (1 − isolatedFraction)
  // where isolatedFraction = isolatedCount / max(personCount, 1)
  const isolatedFraction = isolatedCount / Math.max(personCount, 1)
  const raw =
    REACHABILITY_WEIGHT * reachability + ISOLATION_WEIGHT * (1 - isolatedFraction)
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
