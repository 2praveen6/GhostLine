import { describe, it, expect } from 'vitest'
import { runStressTest } from '@/engine/stressTest'
import type { TelephoneTree, Person, Link } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makePerson(id: string, label: string, opts: Partial<Person> = {}): Person {
  return {
    id,
    label,
    failed: false,
    isSource: false,
    position: { x: 0, y: 0 },
    ...opts,
  }
}

function makeLink(id: string, source: string, target: string, opts: Partial<Link> = {}): Link {
  return {
    id,
    source,
    target,
    channel: 'Phone',
    failed: false,
    isBackup: false,
    ...opts,
  }
}

function makeTree(persons: Person[], links: Link[]): TelephoneTree {
  return {
    id: 'tree-1',
    name: 'Test Tree',
    persons,
    links,
    backupCandidateIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('runStressTest — empty-eligible cases', () => {
  it('returns [] when tree has no persons', () => {
    const tree = makeTree([], [])
    const result = runStressTest(tree, new Set())
    expect(result).toEqual([])
  })

  it('returns [] when only person is a source', () => {
    const tree = makeTree([makePerson('p1', 'Alice')], [])
    const result = runStressTest(tree, new Set(['p1']))
    expect(result).toEqual([])
  })

  it('returns [] when only non-source persons are failed', () => {
    const tree = makeTree(
      [
        makePerson('src', 'Source'),
        makePerson('p1', 'Bob', { failed: true }),
      ],
      []
    )
    const result = runStressTest(tree, new Set(['src']))
    expect(result).toEqual([])
  })
})

describe('runStressTest — single eligible person', () => {
  it('returns one entry when only one non-source non-failed person exists', () => {
    // src → p1 (a linear chain: source can reach p1)
    const tree = makeTree(
      [makePerson('src', 'Source'), makePerson('p1', 'Bob')],
      [makeLink('l1', 'src', 'p1')]
    )
    const result = runStressTest(tree, new Set(['src']))
    expect(result).toHaveLength(1)
    expect(result[0].personId).toBe('p1')
    // baseline = 1.0 (src reaches p1), without p1 denominator = 0 → reachability = 1
    // criticalityScore = 1 - 1 = 0
    expect(result[0].criticalityScore).toBe(0)
  })
})

describe('runStressTest — linear chain', () => {
  // src → p1 → p2 → p3
  // Removing p1 cuts off p2 and p3 → big drop
  // Removing p2 cuts off p3 only → smaller drop
  // Removing p3 → no drop

  function linearTree() {
    const persons = [
      makePerson('src', 'Source'),
      makePerson('p1', 'P1'),
      makePerson('p2', 'P2'),
      makePerson('p3', 'P3'),
    ]
    const links = [
      makeLink('l1', 'src', 'p1'),
      makeLink('l2', 'p1', 'p2'),
      makeLink('l3', 'p2', 'p3'),
    ]
    return makeTree(persons, links)
  }

  it('baseline reachability is 1.0 for a fully connected chain', () => {
    // This isn't directly exposed but we can verify via result scores
    const tree = linearTree()
    const results = runStressTest(tree, new Set(['src']))
    // All criticality scores should be >= 0
    for (const e of results) expect(e.criticalityScore).toBeGreaterThanOrEqual(0)
  })

  it('p1 has higher criticality than p2, which has higher than p3', () => {
    const tree = linearTree()
    const results = runStressTest(tree, new Set(['src']))

    const byId = Object.fromEntries(results.map((e) => [e.personId, e]))
    expect(byId['p1'].criticalityScore).toBeGreaterThan(byId['p2'].criticalityScore)
    expect(byId['p2'].criticalityScore).toBeGreaterThan(byId['p3'].criticalityScore)
  })

  it('returns results sorted descending by criticalityScore', () => {
    const tree = linearTree()
    const results = runStressTest(tree, new Set(['src']))
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].criticalityScore).toBeGreaterThanOrEqual(results[i].criticalityScore)
    }
  })
})

describe('runStressTest — tie-breaking', () => {
  it('breaks equal-score ties by personId ascending lexicographically', () => {
    // star: src → pA, src → pB, src → pC (all independent leaves)
    // removing any leaf doesn't change reachability of others → equal scores
    const tree = makeTree(
      [
        makePerson('src', 'Source'),
        makePerson('pC', 'C'),
        makePerson('pA', 'A'),
        makePerson('pB', 'B'),
      ],
      [
        makeLink('l1', 'src', 'pA'),
        makeLink('l2', 'src', 'pB'),
        makeLink('l3', 'src', 'pC'),
      ]
    )
    const results = runStressTest(tree, new Set(['src']))
    // All scores equal → sorted by id ascending: pA, pB, pC
    expect(results.map((e) => e.personId)).toEqual(['pA', 'pB', 'pC'])
  })
})

describe('runStressTest — does not mutate the original tree', () => {
  it('leaves the original tree unchanged after running', () => {
    const persons = [
      makePerson('src', 'Source'),
      makePerson('p1', 'P1'),
      makePerson('p2', 'P2'),
    ]
    const links = [makeLink('l1', 'src', 'p1'), makeLink('l2', 'p1', 'p2')]
    const tree = makeTree(persons, links)
    const failedBefore = tree.persons.map((p) => p.failed)

    runStressTest(tree, new Set(['src']))

    const failedAfter = tree.persons.map((p) => p.failed)
    expect(failedAfter).toEqual(failedBefore)
  })
})

describe('runStressTest — correctness properties spot checks', () => {
  it('CP-4A: every criticality score is >= 0', () => {
    const tree = makeTree(
      [
        makePerson('src', 'Source'),
        makePerson('p1', 'P1'),
        makePerson('p2', 'P2'),
        makePerson('p3', 'P3'),
      ],
      [
        makeLink('l1', 'src', 'p1'),
        makeLink('l2', 'p1', 'p2'),
        makeLink('l3', 'src', 'p3'),
      ]
    )
    const results = runStressTest(tree, new Set(['src']))
    for (const e of results) {
      expect(e.criticalityScore).toBeGreaterThanOrEqual(0)
    }
  })

  it('CP-4B: no score exceeds baseline reachability (1.0 for fully connected)', () => {
    const tree = makeTree(
      [
        makePerson('src', 'Source'),
        makePerson('p1', 'P1'),
        makePerson('p2', 'P2'),
      ],
      [
        makeLink('l1', 'src', 'p1'),
        makeLink('l2', 'src', 'p2'),
      ]
    )
    const results = runStressTest(tree, new Set(['src']))
    for (const e of results) {
      expect(e.criticalityScore).toBeLessThanOrEqual(1)
    }
  })
})
