import { describe, it, expect } from 'vitest'
import { multisourceBFS, computeReachability } from '@/engine/reachability'
import type { TelephoneTree, Person, Link } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makePerson(id: string, failed = false, isSource = false): Person {
  return { id, label: id, failed, isSource, position: { x: 0, y: 0 } }
}

function makeLink(id: string, source: string, target: string, failed = false): Link {
  return { id, source, target, channel: 'Phone', failed, isBackup: false }
}

function makeTree(persons: Person[], links: Link[]): TelephoneTree {
  return {
    id: 'tree-1',
    name: 'Test',
    persons,
    links,
    backupCandidateIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

// ─── multisourceBFS ───────────────────────────────────────────────────────────

describe('multisourceBFS', () => {
  it('returns empty set for empty tree', () => {
    const tree = makeTree([], [])
    const result = multisourceBFS(tree, new Set(['x']))
    expect(result.size).toBe(0)
  })

  it('returns empty set when sources set is empty', () => {
    const tree = makeTree([makePerson('A'), makePerson('B')], [makeLink('l1', 'A', 'B')])
    const result = multisourceBFS(tree, new Set())
    expect(result.size).toBe(0)
  })

  it('returns empty set when sources are all failed', () => {
    const tree = makeTree(
      [makePerson('A', true), makePerson('B')],
      [makeLink('l1', 'A', 'B')]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.size).toBe(0)
  })

  it('excludes sources from the returned set', () => {
    const tree = makeTree(
      [makePerson('A'), makePerson('B')],
      [makeLink('l1', 'A', 'B')]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.has('A')).toBe(false)
    expect(result.has('B')).toBe(true)
  })

  it('traverses directed links — does not traverse backwards', () => {
    // A → B only; source is B, B cannot reach A through the directed edge
    const tree = makeTree(
      [makePerson('A'), makePerson('B')],
      [makeLink('l1', 'A', 'B')]
    )
    const result = multisourceBFS(tree, new Set(['B']))
    expect(result.has('A')).toBe(false)
    expect(result.size).toBe(0)
  })

  it('reaches all persons in a linear chain', () => {
    // A → B → C → D
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [
        makeLink('l1', 'A', 'B'),
        makeLink('l2', 'B', 'C'),
        makeLink('l3', 'C', 'D'),
      ]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result).toEqual(new Set(['B', 'C', 'D']))
  })

  it('handles multi-source seeds', () => {
    // A → B, C → D (two disconnected chains; seed both A and C)
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [makeLink('l1', 'A', 'B'), makeLink('l2', 'C', 'D')]
    )
    const result = multisourceBFS(tree, new Set(['A', 'C']))
    expect(result).toEqual(new Set(['B', 'D']))
  })

  it('skips failed persons even if reachable via links', () => {
    // A → B(failed) → C
    const tree = makeTree(
      [makePerson('A'), makePerson('B', true), makePerson('C')],
      [makeLink('l1', 'A', 'B'), makeLink('l2', 'B', 'C')]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.has('B')).toBe(false)
    expect(result.has('C')).toBe(false)
  })

  it('skips failed links', () => {
    // A → B(failed link) → C
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C')],
      [makeLink('l1', 'A', 'B', true), makeLink('l2', 'B', 'C')]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.size).toBe(0)
  })

  it('visits each person exactly once (no duplicates)', () => {
    // Diamond: A → B, A → C, B → D, C → D
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [
        makeLink('l1', 'A', 'B'),
        makeLink('l2', 'A', 'C'),
        makeLink('l3', 'B', 'D'),
        makeLink('l4', 'C', 'D'),
      ]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.size).toBe(3) // B, C, D — each exactly once
    expect(result.has('D')).toBe(true)
  })

  it('handles fully-connected graph', () => {
    // A → B, A → C, B → C (all reachable from A)
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C')],
      [makeLink('l1', 'A', 'B'), makeLink('l2', 'A', 'C'), makeLink('l3', 'B', 'C')]
    )
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result).toEqual(new Set(['B', 'C']))
  })

  it('single-node graph with self as source returns empty set', () => {
    const tree = makeTree([makePerson('A')], [])
    const result = multisourceBFS(tree, new Set(['A']))
    expect(result.size).toBe(0)
  })
})

// ─── computeReachability ──────────────────────────────────────────────────────

describe('computeReachability', () => {
  it('returns 0 when sources set is empty', () => {
    const tree = makeTree(
      [makePerson('A'), makePerson('B')],
      [makeLink('l1', 'A', 'B')]
    )
    expect(computeReachability(tree, new Set())).toBe(0)
  })

  it('returns 1 when all non-source persons are failed (zero denominator, sources non-empty)', () => {
    const tree = makeTree(
      [makePerson('A'), makePerson('B', true)],
      [makeLink('l1', 'A', 'B')]
    )
    expect(computeReachability(tree, new Set(['A']))).toBe(1)
  })

  it('returns 1 when no non-source persons exist at all', () => {
    const tree = makeTree([makePerson('A')], [])
    expect(computeReachability(tree, new Set(['A']))).toBe(1)
  })

  it('returns 0 when source is designated but no links exist', () => {
    const tree = makeTree([makePerson('A'), makePerson('B'), makePerson('C')], [])
    expect(computeReachability(tree, new Set(['A']))).toBe(0)
  })

  it('returns 1.0 for fully-connected linear chain', () => {
    // A → B → C → D; source = A
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [
        makeLink('l1', 'A', 'B'),
        makeLink('l2', 'B', 'C'),
        makeLink('l3', 'C', 'D'),
      ]
    )
    expect(computeReachability(tree, new Set(['A']))).toBe(1)
  })

  it('returns 0.5 when half the non-source persons are reachable', () => {
    // A → B, A cannot reach C or D (no links to them)
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C')],
      [makeLink('l1', 'A', 'B')]
    )
    // non-source non-failed: B, C (2); reached: B (1) → 0.5
    expect(computeReachability(tree, new Set(['A']))).toBe(0.5)
  })

  it('rounds to 4 decimal places', () => {
    // 1/3 ≈ 0.3333
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [makeLink('l1', 'A', 'B')]
    )
    // non-source non-failed: B, C, D (3); reached: B (1) → 1/3
    const r = computeReachability(tree, new Set(['A']))
    expect(r).toBe(0.3333)
  })

  it('returns value in [0, 1] range', () => {
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C')],
      [makeLink('l1', 'A', 'B'), makeLink('l2', 'A', 'C')]
    )
    const r = computeReachability(tree, new Set(['A']))
    expect(r).toBeGreaterThanOrEqual(0)
    expect(r).toBeLessThanOrEqual(1)
  })

  it('returns 1 for empty tree with an arbitrary source (zero denominator guard)', () => {
    // Empty tree: sources non-empty, denominator = 0 → vacuously 1 per R2.6
    const tree = makeTree([], [])
    expect(computeReachability(tree, new Set(['nonexistent']))).toBe(1)
  })

  it('failed persons are excluded from denominator', () => {
    // A → B, C is failed non-source
    // denominator = 1 (only B; C is failed so excluded)
    // numerator = 1 (B reached) → 1.0
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C', true)],
      [makeLink('l1', 'A', 'B')]
    )
    expect(computeReachability(tree, new Set(['A']))).toBe(1)
  })

  it('multi-source reaches union of their subtrees', () => {
    // A → B, C → D (two independent chains; sources: A and C)
    const tree = makeTree(
      [makePerson('A'), makePerson('B'), makePerson('C'), makePerson('D')],
      [makeLink('l1', 'A', 'B'), makeLink('l2', 'C', 'D')]
    )
    // non-source non-failed: B, D (2); reached: B, D (2) → 1.0
    expect(computeReachability(tree, new Set(['A', 'C']))).toBe(1)
  })

  it('all-failed graph: denominator = 0 with non-empty sources → 1 (vacuously all reached)', () => {
    // Both persons are failed. 'A' is in sources but is also failed.
    // Denominator = non-source non-failed persons = 0 (B is failed).
    // sources.size > 0 → denominator guard fires → return 1.
    const tree = makeTree(
      [makePerson('A', true), makePerson('B', true)],
      [makeLink('l1', 'A', 'B')]
    )
    expect(computeReachability(tree, new Set(['A']))).toBe(1)
  })
})
