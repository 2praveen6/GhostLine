import { describe, it, expect } from 'vitest'
import {
  emptyGraph,
  createNode,
  removeNode,
  createEdge,
  removeEdge,
  buildAdjacency,
  bfsReachable,
  connectedComponents,
} from '@/engine/graph'

describe('emptyGraph', () => {
  it('returns a graph with no nodes or edges', () => {
    const g = emptyGraph()
    expect(g.nodes).toHaveLength(0)
    expect(g.edges).toHaveLength(0)
  })
})

describe('createNode', () => {
  it('adds a node with a unique id', () => {
    const g = createNode(emptyGraph(), { label: 'A' })
    expect(g.nodes).toHaveLength(1)
    expect(g.nodes[0].label).toBe('A')
    expect(g.nodes[0].id).toBeTruthy()
  })

  it('does not mutate the original graph', () => {
    const original = emptyGraph()
    createNode(original)
    expect(original.nodes).toHaveLength(0)
  })
})

describe('removeNode', () => {
  it('removes the node and its incident edges', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    const [a, b] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = removeNode(g, a.id)
    expect(g.nodes).toHaveLength(1)
    expect(g.edges).toHaveLength(0)
  })
})

describe('buildAdjacency', () => {
  it('excludes failed nodes and edges', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    const [a, b] = g.nodes
    g = createEdge(g, a.id, b.id)
    // fail the edge
    g = { ...g, edges: g.edges.map((e) => ({ ...e, failed: true })) }
    const adj = buildAdjacency(g)
    expect(adj.get(a.id)).toHaveLength(0)
  })
})

describe('bfsReachable', () => {
  it('finds all nodes reachable in a connected graph', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b, c] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = createEdge(g, b.id, c.id)
    const adj = buildAdjacency(g)
    const reachable = bfsReachable(adj, a.id)
    expect(reachable.size).toBe(3)
  })
})

describe('connectedComponents', () => {
  it('returns two components for a disconnected graph', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b] = g.nodes
    g = createEdge(g, a.id, b.id)
    // c is isolated
    const components = connectedComponents(g)
    expect(components).toHaveLength(2)
  })
})
