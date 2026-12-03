import type { Graph } from '@/types'
import { v4 as uuidv4 } from 'uuid'

// ─── Helper ───────────────────────────────────────────────────────────────────

function node(label: string) {
  return { id: uuidv4(), label, meta: {}, failed: false }
}

function edge(source: string, target: string, latency = 1, bandwidth = 1000) {
  return { id: uuidv4(), source, target, latency, bandwidth, failed: false }
}

// ─── Star topology ────────────────────────────────────────────────────────────

export function starTopology(leafCount = 5): Graph {
  const hub = node('Hub')
  const leaves = Array.from({ length: leafCount }, (_, i) => node(`Leaf-${i + 1}`))
  const edges = leaves.map((l) => edge(hub.id, l.id))
  return { nodes: [hub, ...leaves], edges }
}

// ─── Ring topology ────────────────────────────────────────────────────────────

export function ringTopology(size = 6): Graph {
  const nodes = Array.from({ length: size }, (_, i) => node(`Node-${i + 1}`))
  const edges = nodes.map((n, i) => edge(n.id, nodes[(i + 1) % size].id))
  return { nodes, edges }
}

// ─── Mesh (fully-connected) ───────────────────────────────────────────────────

export function meshTopology(size = 4): Graph {
  const nodes = Array.from({ length: size }, (_, i) => node(`Node-${i + 1}`))
  const edges = []
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      edges.push(edge(nodes[i].id, nodes[j].id))
    }
  }
  return { nodes, edges }
}

// ─── Tree topology ────────────────────────────────────────────────────────────

export function treeTopology(depth = 3, branching = 2): Graph {
  const nodes = [node('Root')]
  const edges = []

  let current = 0
  for (let d = 0; d < depth - 1; d++) {
    const levelEnd = nodes.length
    while (current < levelEnd) {
      for (let b = 0; b < branching; b++) {
        const child = node(`N-${nodes.length}`)
        edges.push(edge(nodes[current].id, child.id))
        nodes.push(child)
      }
      current++
    }
  }

  return { nodes, edges }
}

// ─── Catalog ──────────────────────────────────────────────────────────────────

export const BUILT_IN_SCENARIOS = [
  { id: 'star-5', name: 'Star (5 leaves)', description: 'Single hub with 5 leaf nodes', factory: () => starTopology(5) },
  { id: 'ring-6', name: 'Ring (6 nodes)', description: '6-node ring topology', factory: () => ringTopology(6) },
  { id: 'mesh-4', name: 'Mesh (4 nodes)', description: 'Fully-connected mesh of 4 nodes', factory: () => meshTopology(4) },
  { id: 'tree-3-2', name: 'Tree (depth 3, branching 2)', description: 'Binary tree of depth 3', factory: () => treeTopology(3, 2) },
]
