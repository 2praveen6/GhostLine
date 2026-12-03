/**
 * Unit tests for src/engine/simulator.ts
 *
 * Covers applyFailures and computeSimulationResult using the TelephoneTree data model.
 * Full test suite is in Phase 3 task 10; this file contains smoke tests to verify
 * the new implementation compiles and runs correctly.
 */
import { describe, it, expect } from 'vitest'
import { applyFailures, computeSimulationResult } from '@/engine/simulator'
import type { TelephoneTree, Failures } from '@/types'

// ─── Test fixture helpers ─────────────────────────────────────────────────────

function makeTree(): TelephoneTree {
  return {
    id: 'tree-1',
    name: 'Test Tree',
    persons: [
      { id: 'p1', label: 'Alice', failed: false, isSource: true, position: { x: 0, y: 0 } },
      { id: 'p2', label: 'Bob', failed: false, isSource: false, position: { x: 1, y: 0 } },
      { id: 'p3', label: 'Carol', failed: false, isSource: false, position: { x: 2, y: 0 } },
    ],
    links: [
      { id: 'l1', source: 'p1', target: 'p2', channel: 'Phone', failed: false, isBackup: false },
      { id: 'l2', source: 'p2', target: 'p3', channel: 'SMS', failed: false, isBackup: false },
    ],
    backupCandidateIds: [],
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  }
}

const noFailures: Failures = { personIds: [], linkIds: [], channels: [] }

// ─── applyFailures ────────────────────────────────────────────────────────────

describe('applyFailures', () => {
  it('returns a new object — does not mutate the original tree', () => {
    const tree = makeTree()
    const result = applyFailures(tree, { personIds: ['p2'], linkIds: [], channels: [] })

    // Original unchanged
    expect(tree.persons.find((p) => p.id === 'p2')!.failed).toBe(false)
    // Clone updated
    expect(result.persons.find((p) => p.id === 'p2')!.failed).toBe(true)
    // Different object references
    expect(result).not.toBe(tree)
    expect(result.persons).not.toBe(tree.persons)
  })

  it('marks persons failed by ID', () => {
    const tree = makeTree()
    const result = applyFailures(tree, { personIds: ['p1', 'p3'], linkIds: [], channels: [] })
    expect(result.persons.find((p) => p.id === 'p1')!.failed).toBe(true)
    expect(result.persons.find((p) => p.id === 'p3')!.failed).toBe(true)
    expect(result.persons.find((p) => p.id === 'p2')!.failed).toBe(false)
  })

  it('marks links failed by ID', () => {
    const tree = makeTree()
    const result = applyFailures(tree, { personIds: [], linkIds: ['l1'], channels: [] })
    expect(result.links.find((l) => l.id === 'l1')!.failed).toBe(true)
    expect(result.links.find((l) => l.id === 'l2')!.failed).toBe(false)
  })

  it('marks all links of a given channel type as failed', () => {
    const tree = makeTree()
    const result = applyFailures(tree, { personIds: [], linkIds: [], channels: ['Phone'] })
    expect(result.links.find((l) => l.id === 'l1')!.failed).toBe(true) // Phone
    expect(result.links.find((l) => l.id === 'l2')!.failed).toBe(false) // SMS
  })

  it('silently ignores unknown person and link IDs', () => {
    const tree = makeTree()
    expect(() =>
      applyFailures(tree, { personIds: ['nonexistent'], linkIds: ['also-nope'], channels: [] })
    ).not.toThrow()
  })

  it('with no failures returns a structurally equivalent tree', () => {
    const tree = makeTree()
    const result = applyFailures(tree, noFailures)
    expect(result.persons.every((p) => !p.failed)).toBe(true)
    expect(result.links.every((l) => !l.failed)).toBe(true)
  })
})

// ─── computeSimulationResult ──────────────────────────────────────────────────

describe('computeSimulationResult', () => {
  it('does not mutate the original tree (CP-3A)', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])
    const failures: Failures = { personIds: ['p2'], linkIds: [], channels: [] }

    computeSimulationResult(tree, sources, failures)

    expect(tree.persons.find((p) => p.id === 'p2')!.failed).toBe(false)
    expect(tree.links.every((l) => !l.failed)).toBe(true)
  })

  it('reachable set contains persons reachable from source', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])
    const result = computeSimulationResult(tree, sources, noFailures)

    expect(result.reachable.has('p1')).toBe(true)
    expect(result.reachable.has('p2')).toBe(true)
    expect(result.reachable.has('p3')).toBe(true)
  })

  it('failing the middle person reduces reachability (CP-3B)', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])

    const before = computeSimulationResult(tree, sources, noFailures)
    const after = computeSimulationResult(tree, sources, { personIds: ['p2'], linkIds: [], channels: [] })

    expect(after.metrics.reachability).toBeLessThanOrEqual(before.metrics.reachability)
  })

  it('failure log has one entry per newly-failed entity', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])
    const failures: Failures = { personIds: ['p2'], linkIds: ['l1'], channels: [] }

    const result = computeSimulationResult(tree, sources, failures)

    // p2 (person) + l1 (link) = 2 entries
    expect(result.failureLog).toHaveLength(2)
    expect(result.failureLog.some((e) => e.entityId === 'p2' && e.entityType === 'person')).toBe(true)
    expect(result.failureLog.some((e) => e.entityId === 'l1' && e.entityType === 'link')).toBe(true)
  })

  it('failure log entries have ISO-8601 timestamps', () => {
    const tree = makeTree()
    const result = computeSimulationResult(tree, new Set(['p1']), {
      personIds: ['p2'],
      linkIds: [],
      channels: [],
    })
    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    for (const entry of result.failureLog) {
      expect(entry.timestamp).toMatch(isoRegex)
    }
  })

  it('componentCount reflects connected components in simulated tree', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])

    // Failing p2 disconnects p3 from p1 → at least 2 components (p1 alone, p3 alone)
    const result = computeSimulationResult(tree, sources, {
      personIds: ['p2'],
      linkIds: [],
      channels: [],
    })

    expect(result.componentCount).toBeGreaterThanOrEqual(2)
  })

  it('isolated contains persons with no active in/out links', () => {
    const tree = makeTree()
    const sources = new Set(['p1'])

    // Failing both links leaves p1, p2, p3 all isolated
    const result = computeSimulationResult(tree, sources, {
      personIds: [],
      linkIds: ['l1', 'l2'],
      channels: [],
    })

    expect(result.isolated).toContain('p1')
    expect(result.isolated).toContain('p2')
    expect(result.isolated).toContain('p3')
  })

  it('metrics.reachability is in [0, 1]', () => {
    const tree = makeTree()
    const result = computeSimulationResult(tree, new Set(['p1']), noFailures)
    expect(result.metrics.reachability).toBeGreaterThanOrEqual(0)
    expect(result.metrics.reachability).toBeLessThanOrEqual(1)
  })

  it('metrics.resilienceScore is in [0, 1]', () => {
    const tree = makeTree()
    const result = computeSimulationResult(tree, new Set(['p1']), noFailures)
    expect(result.metrics.resilienceScore).toBeGreaterThanOrEqual(0)
    expect(result.metrics.resilienceScore).toBeLessThanOrEqual(1)
  })
})
