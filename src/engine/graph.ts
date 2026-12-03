import type { Graph, GraphNode, GraphEdge, NodeId, EdgeId } from '@/types'
import { v4 as uuidv4 } from 'uuid'

// ─── Mutations (return new Graph, never mutate in place) ──────────────────────

export function createNode(graph: Graph, partial: Partial<Omit<GraphNode, 'id'>> = {}): Graph {
  const node: GraphNode = {
    id: uuidv4(),
    label: partial.label ?? 'New Node',
    meta: partial.meta ?? {},
    failed: false,
  }
  return { ...graph, nodes: [...graph.nodes, node] }
}

export function removeNode(graph: Graph, nodeId: NodeId): Graph {
  return {
    nodes: graph.nodes.filter((n) => n.id !== nodeId),
    edges: graph.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
  }
}

export function updateNode(graph: Graph, nodeId: NodeId, patch: Partial<GraphNode>): Graph {
  return {
    ...graph,
    nodes: graph.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
  }
}

export function createEdge(
  graph: Graph,
  source: NodeId,
  target: NodeId,
  partial: Partial<Omit<GraphEdge, 'id' | 'source' | 'target'>> = {}
): Graph {
  const edge: GraphEdge = {
    id: uuidv4(),
    source,
    target,
    latency: partial.latency ?? 1,
    bandwidth: partial.bandwidth ?? 1000,
    failed: false,
  }
  return { ...graph, edges: [...graph.edges, edge] }
}

export function removeEdge(graph: Graph, edgeId: EdgeId): Graph {
  return { ...graph, edges: graph.edges.filter((e) => e.id !== edgeId) }
}

export function updateEdge(graph: Graph, edgeId: EdgeId, patch: Partial<GraphEdge>): Graph {
  return {
    ...graph,
    edges: graph.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
  }
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export function getNode(graph: Graph, nodeId: NodeId): GraphNode | undefined {
  return graph.nodes.find((n) => n.id === nodeId)
}

export function getEdge(graph: Graph, edgeId: EdgeId): GraphEdge | undefined {
  return graph.edges.find((e) => e.id === edgeId)
}

/** Adjacency list for active (non-failed) nodes and edges. */
export function buildAdjacency(graph: Graph): Map<NodeId, NodeId[]> {
  const adj = new Map<NodeId, NodeId[]>()
  for (const node of graph.nodes) {
    if (!node.failed) adj.set(node.id, [])
  }
  for (const edge of graph.edges) {
    if (edge.failed) continue
    if (!adj.has(edge.source) || !adj.has(edge.target)) continue
    adj.get(edge.source)!.push(edge.target)
    adj.get(edge.target)!.push(edge.source)
  }
  return adj
}

/** BFS from a start node over the active adjacency list. */
export function bfsReachable(adj: Map<NodeId, NodeId[]>, start: NodeId): Set<NodeId> {
  const visited = new Set<NodeId>()
  if (!adj.has(start)) return visited
  const queue = [start]
  visited.add(start)
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const neighbor of adj.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor)
        queue.push(neighbor)
      }
    }
  }
  return visited
}

/** All weakly-connected components of active nodes. */
export function connectedComponents(graph: Graph): NodeId[][] {
  const adj = buildAdjacency(graph)
  const unvisited = new Set(adj.keys())
  const components: NodeId[][] = []
  for (const start of unvisited) {
    if (!unvisited.has(start)) continue
    const component = bfsReachable(adj, start)
    components.push([...component])
    for (const id of component) unvisited.delete(id)
  }
  return components
}

/** Empty graph factory. */
export function emptyGraph(): Graph {
  return { nodes: [], edges: [] }
}
