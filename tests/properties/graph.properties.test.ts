import { describe, it } from 'vitest'
import * as fc from 'fast-check'
import { emptyGraph, createNode, createEdge, connectedComponents } from '@/engine/graph'
import type { Graph } from '@/types'

// ─── Arbitrary graph builder ──────────────────────────────────────────────────

const arbGraph = fc.integer({ min: 1, max: 8 }).chain((nodeCount) => {
  return fc
    .array(
      fc.tuple(
        fc.integer({ min: 0, max: nodeCount - 1 }),
        fc.integer({ min: 0, max: nodeCount - 1 })
      ),
      { minLength: 0, maxLength: nodeCount * 2 }
    )
    .map((edgePairs) => {
      let g: Graph = emptyGraph()
      for (let i = 0; i < nodeCount; i++) {
        g = createNode(g, { label: `N${i}` })
      }
      for (const [s, t] of edgePairs) {
        if (s !== t) {
          const src = g.nodes[s]?.id
          const tgt = g.nodes[t]?.id
          if (src && tgt) g = createEdge(g, src, tgt)
        }
      }
      return g
    })
})

describe('graph properties', () => {
  it('component count ≤ node count', () => {
    fc.assert(
      fc.property(arbGraph, (g) => {
        const components = connectedComponents(g)
        return components.length <= g.nodes.length
      })
    )
  })

  it('every node appears in exactly one component', () => {
    fc.assert(
      fc.property(arbGraph, (g) => {
        const components = connectedComponents(g)
        const seen = new Set<string>()
        for (const comp of components) {
          for (const id of comp) {
            if (seen.has(id)) return false
            seen.add(id)
          }
        }
        return seen.size === g.nodes.length
      })
    )
  })
})
