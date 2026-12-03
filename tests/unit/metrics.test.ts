import { describe, it, expect } from 'vitest'
import {
  computeTreeMetrics,
  REACHABILITY_WEIGHT,
  ISOLATION_WEIGHT,
} from '@/engine/metrics'
import type { TelephoneTree } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTree(
  persons: Array<{ id: string; failed?: boolean; isSource?: boolean }>,
  links: Array<{ id: string; source: string; target: string; failed?: boolean }>
): TelephoneTree {
  return {
    id: 'test',
    name: 'Test',
    persons: persons.map((p) => ({
      id: p.id,
      label: p.id,
      failed: p.failed ?? false,
      isSource: p.isSource ?? false,
      position: { x: 0, y: 0 },
    })),
    links: links.map((l) => ({
      id: l.id,
      source: l.source,
      target: l.target,
      channel: 'Phone' as const,
      failed: l.failed ?? false,
      isBackup: false,
    })),
    backupCandidateIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

const emptySources = new Set<string>()

// ─── Zero-person guard ────────────────────────────────────────────────────────

describe('computeTreeMetrics – zero persons', () => {
  it('returns all zeros without throwing', () => {
    const tree = makeTree([], [])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.reachability).toBe(0)
    expect(m.personCount).toBe(0)
    expect(m.linkCount).toBe(0)
    expect(m.componentCount).toBe(0)
    expect(m.isolatedCount).toBe(0)
    expect(m.resilienceScore).toBe(0)
  })
})

// ─── Basic counts ─────────────────────────────────────────────────────────────

describe('computeTreeMetrics – counts', () => {
  it('counts only non-failed persons', () => {
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b', failed: true }],
      [{ id: 'e1', source: 'a', target: 'b' }]
    )
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.personCount).toBe(1)
  })

  it('counts only non-failed links', () => {
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'a', failed: true },
      ]
    )
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.linkCount).toBe(1)
  })
})

// ─── Isolated count ───────────────────────────────────────────────────────────

describe('computeTreeMetrics – isolatedCount', () => {
  it('counts a lone node as isolated', () => {
    const tree = makeTree([{ id: 'a' }, { id: 'b' }], [])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.isolatedCount).toBe(2)
  })

  it('reports 0 isolated when every node has at least one active link', () => {
    // a→b, so a has out-degree 1 and b has in-degree 1
    const tree = makeTree([{ id: 'a' }, { id: 'b' }], [{ id: 'e1', source: 'a', target: 'b' }])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.isolatedCount).toBe(0)
  })

  it('node is not isolated when it has only an in-edge', () => {
    // c receives a link but sends none → not isolated (in-degree ≥ 1)
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [{ id: 'e1', source: 'a', target: 'c' }, { id: 'e2', source: 'a', target: 'b' }]
    )
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.isolatedCount).toBe(0)
  })
})

// ─── Component count ──────────────────────────────────────────────────────────

describe('computeTreeMetrics – componentCount', () => {
  it('one connected component for a fully connected tree', () => {
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }]
    )
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.componentCount).toBe(1)
  })

  it('two components when no links exist between two nodes', () => {
    const tree = makeTree([{ id: 'a' }, { id: 'b' }], [])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.componentCount).toBe(2)
  })

  it('failed persons are excluded from component counting', () => {
    // a and b active but disconnected; c failed
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }, { id: 'c', failed: true }],
      [{ id: 'e1', source: 'a', target: 'c' }] // link to failed person
    )
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.componentCount).toBe(2) // a and b are two separate components
  })
})

// ─── ResilienceScore formula ──────────────────────────────────────────────────

describe('computeTreeMetrics – resilienceScore formula', () => {
  it('matches the formula for a fully reachable, non-isolated graph', () => {
    // a is source, b is reachable. No isolated nodes.
    // reachability = 1, isolatedFraction = 0 → score = 0.7*1 + 0.3*1 = 1
    const tree = makeTree(
      [{ id: 'a', isSource: true }, { id: 'b' }],
      [{ id: 'e1', source: 'a', target: 'b' }]
    )
    const sources = new Set(['a'])
    const m = computeTreeMetrics(tree, sources)
    expect(m.resilienceScore).toBeCloseTo(1, 4)
  })

  it('matches the formula for a fully isolated graph (no links, no sources)', () => {
    // reachability = 0 (no sources), isolatedFraction = 1
    // raw = 0.7*0 + 0.3*(1-1) = 0 → score = 0
    const tree = makeTree([{ id: 'a' }, { id: 'b' }], [])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.resilienceScore).toBeCloseTo(0, 4)
  })

  it('spot-check: half isolated, half reachable', () => {
    // 4 persons: source=a, reachable=b (via a→b), c and d isolated
    // personCount = 4, isolatedCount = 2 (c, d)
    // reachability = 1/3 (1 reached out of 3 non-source)
    // isolatedFraction = 2/4 = 0.5
    // raw = 0.7*(1/3) + 0.3*(1-0.5) = 0.7/3 + 0.15 ≈ 0.2333 + 0.15 = 0.3833
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      [{ id: 'e1', source: 'a', target: 'b' }]
    )
    const sources = new Set(['a'])
    const m = computeTreeMetrics(tree, sources)
    const expectedReachability = Math.round((1 / 3) * 10_000) / 10_000
    const isolatedFraction = 2 / 4
    const expectedRaw =
      REACHABILITY_WEIGHT * expectedReachability + ISOLATION_WEIGHT * (1 - isolatedFraction)
    expect(m.resilienceScore).toBeCloseTo(expectedRaw, 4)
  })
})

// ─── Clamping ─────────────────────────────────────────────────────────────────

describe('computeTreeMetrics – resilienceScore clamping', () => {
  it('never returns a value above 1', () => {
    const tree = makeTree(
      [{ id: 'a' }, { id: 'b' }],
      [{ id: 'e1', source: 'a', target: 'b' }]
    )
    const sources = new Set(['a'])
    const m = computeTreeMetrics(tree, sources)
    expect(m.resilienceScore).toBeLessThanOrEqual(1)
  })

  it('never returns a value below 0', () => {
    const tree = makeTree([{ id: 'a' }], [])
    const m = computeTreeMetrics(tree, emptySources)
    expect(m.resilienceScore).toBeGreaterThanOrEqual(0)
  })
})

// ─── Named constant values ────────────────────────────────────────────────────

describe('named constants', () => {
  it('REACHABILITY_WEIGHT is 0.7', () => {
    expect(REACHABILITY_WEIGHT).toBe(0.7)
  })

  it('ISOLATION_WEIGHT is 0.3', () => {
    expect(ISOLATION_WEIGHT).toBe(0.3)
  })

  it('weights sum to 1', () => {
    expect(REACHABILITY_WEIGHT + ISOLATION_WEIGHT).toBeCloseTo(1, 10)
  })
})
