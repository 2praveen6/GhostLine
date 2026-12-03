import type { Graph, NodeId, EdgeId, CriticalityReport, NodeCriticality, EdgeCriticality } from '@/types'
import { buildAdjacency } from './graph'

// ─── Betweenness centrality (Brandes algorithm, unweighted) ──────────────────

export function betweennessCentrality(graph: Graph): Map<NodeId, number> {
  const adj = buildAdjacency(graph)
  const nodes = [...adj.keys()]
  const cb = new Map<NodeId, number>()
  for (const v of nodes) cb.set(v, 0)

  for (const s of nodes) {
    const stack: NodeId[] = []
    const pred = new Map<NodeId, NodeId[]>()
    const sigma = new Map<NodeId, number>()
    const dist = new Map<NodeId, number>()
    for (const v of nodes) {
      pred.set(v, [])
      sigma.set(v, 0)
      dist.set(v, -1)
    }
    sigma.set(s, 1)
    dist.set(s, 0)
    const queue: NodeId[] = [s]

    while (queue.length > 0) {
      const v = queue.shift()!
      stack.push(v)
      for (const w of adj.get(v) ?? []) {
        if (dist.get(w) === -1) {
          queue.push(w)
          dist.set(w, dist.get(v)! + 1)
        }
        if (dist.get(w) === dist.get(v)! + 1) {
          sigma.set(w, sigma.get(w)! + sigma.get(v)!)
          pred.get(w)!.push(v)
        }
      }
    }

    const delta = new Map<NodeId, number>()
    for (const v of nodes) delta.set(v, 0)

    while (stack.length > 0) {
      const w = stack.pop()!
      for (const v of pred.get(w)!) {
        delta.set(v, delta.get(v)! + (sigma.get(v)! / sigma.get(w)!) * (1 + delta.get(w)!))
      }
      if (w !== s) {
        cb.set(w, cb.get(w)! + delta.get(w)!)
      }
    }
  }

  // Normalise by (n-1)(n-2)/2 for undirected
  const n = nodes.length
  const norm = n > 2 ? ((n - 1) * (n - 2)) / 2 : 1
  for (const [v, val] of cb) cb.set(v, val / norm)

  return cb
}

// ─── Degree centrality ────────────────────────────────────────────────────────

export function degreeCentrality(graph: Graph): Map<NodeId, number> {
  const adj = buildAdjacency(graph)
  const n = adj.size
  const result = new Map<NodeId, number>()
  for (const [v, neighbours] of adj) {
    result.set(v, n > 1 ? neighbours.length / (n - 1) : 0)
  }
  return result
}

// ─── Bridge detection (edges whose removal disconnects the graph) ─────────────

export function findBridges(graph: Graph): Set<EdgeId> {
  const adj = buildAdjacency(graph)
  const nodes = [...adj.keys()]
  const disc = new Map<NodeId, number>()
  const low = new Map<NodeId, number>()
  const parent = new Map<NodeId, NodeId | null>()
  const bridges = new Set<EdgeId>()
  let timer = 0

  const dfs = (u: NodeId) => {
    disc.set(u, timer)
    low.set(u, timer)
    timer++

    for (const v of adj.get(u) ?? []) {
      if (!disc.has(v)) {
        parent.set(v, u)
        dfs(v)
        low.set(u, Math.min(low.get(u)!, low.get(v)!))
        if (low.get(v)! > disc.get(u)!) {
          // u-v is a bridge
          const edge = graph.edges.find(
            (e) =>
              !e.failed &&
              ((e.source === u && e.target === v) || (e.source === v && e.target === u))
          )
          if (edge) bridges.add(edge.id)
        }
      } else if (v !== parent.get(u)) {
        low.set(u, Math.min(low.get(u)!, disc.get(v)!))
      }
    }
  }

  for (const v of nodes) {
    if (!disc.has(v)) {
      parent.set(v, null)
      dfs(v)
    }
  }

  return bridges
}

// ─── Full criticality report ──────────────────────────────────────────────────

export function computeCriticality(graph: Graph): CriticalityReport {
  const betweenness = betweennessCentrality(graph)
  const degree = degreeCentrality(graph)
  const bridges = findBridges(graph)

  const nodes: NodeCriticality[] = graph.nodes
    .filter((n) => !n.failed)
    .map((n) => {
      const b = betweenness.get(n.id) ?? 0
      const d = degree.get(n.id) ?? 0
      return {
        nodeId: n.id,
        betweenness: b,
        degree: d,
        score: 0.6 * b + 0.4 * d,
      }
    })
    .sort((a, b) => b.score - a.score)

  const edges: EdgeCriticality[] = graph.edges
    .filter((e) => !e.failed)
    .map((e) => {
      const bridging = bridges.has(e.id)
      return {
        edgeId: e.id,
        bridging,
        score: bridging ? 1.0 : 0.3,
      }
    })
    .sort((a, b) => b.score - a.score)

  return { nodes, edges }
}
