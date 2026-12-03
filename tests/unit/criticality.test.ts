import { describe, it, expect } from 'vitest'
import { emptyGraph, createNode, createEdge } from '@/engine/graph'
import { betweennessCentrality, findBridges, computeCriticality } from '@/engine/criticality'

describe('betweennessCentrality', () => {
  it('gives the highest score to the bridge node in a line', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b, c] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = createEdge(g, b.id, c.id)
    const cb = betweennessCentrality(g)
    // B sits on every A↔C path
    expect(cb.get(b.id)!).toBeGreaterThan(cb.get(a.id)!)
    expect(cb.get(b.id)!).toBeGreaterThan(cb.get(c.id)!)
  })
})

describe('findBridges', () => {
  it('identifies the single bridge in a line graph', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b, c] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = createEdge(g, b.id, c.id)
    const bridges = findBridges(g)
    expect(bridges.size).toBe(2)
  })

  it('finds no bridges in a cycle', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b, c] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = createEdge(g, b.id, c.id)
    g = createEdge(g, c.id, a.id)
    const bridges = findBridges(g)
    expect(bridges.size).toBe(0)
  })
})

describe('computeCriticality', () => {
  it('returns sorted node report', () => {
    let g = emptyGraph()
    g = createNode(g, { label: 'A' })
    g = createNode(g, { label: 'B' })
    g = createNode(g, { label: 'C' })
    const [a, b, c] = g.nodes
    g = createEdge(g, a.id, b.id)
    g = createEdge(g, b.id, c.id)
    const report = computeCriticality(g)
    for (let i = 1; i < report.nodes.length; i++) {
      expect(report.nodes[i - 1].score).toBeGreaterThanOrEqual(report.nodes[i].score)
    }
  })
})
