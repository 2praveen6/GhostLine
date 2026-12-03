import { describe, it, expect } from 'vitest'
import type { TelephoneTree } from '@/types'
import { computeRecoveryPlan } from '@/engine/recovery'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTree(overrides: Partial<TelephoneTree> = {}): TelephoneTree {
  return {
    id: 'tree-1',
    name: 'Test',
    persons: [],
    links: [],
    backupCandidateIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

/**
 * Build a simple two-person tree where the only link is marked failed
 * (simulating a post-failure scenario). The backup link can restore communication.
 *
 * Layout: source (p1) → target (p2), link failed.
 */
function twoPersonFailedTree() {
  const tree = makeTree({
    persons: [
      { id: 'p1', label: 'Alice', failed: false, isSource: true, position: { x: 0, y: 0 } },
      { id: 'p2', label: 'Bob',   failed: false, isSource: false, position: { x: 1, y: 0 } },
    ],
    links: [
      { id: 'l1', source: 'p1', target: 'p2', channel: 'Phone', failed: true, isBackup: true },
    ],
    backupCandidateIds: ['l1'],
  })
  const sources = new Set(['p1'])
  return { tree, sources }
}

/**
 * Three-person chain: p1 → p2 → p3.  Both links failed.
 * Two backup candidates: l1 (p1→p2) and l2 (p2→p3).
 */
function threePersonChainTree() {
  const tree = makeTree({
    persons: [
      { id: 'p1', label: 'Alice', failed: false, isSource: true,  position: { x: 0, y: 0 } },
      { id: 'p2', label: 'Bob',   failed: false, isSource: false, position: { x: 1, y: 0 } },
      { id: 'p3', label: 'Carol', failed: false, isSource: false, position: { x: 2, y: 0 } },
    ],
    links: [
      { id: 'l1', source: 'p1', target: 'p2', channel: 'Phone', failed: true, isBackup: true },
      { id: 'l2', source: 'p2', target: 'p3', channel: 'SMS',   failed: true, isBackup: true },
    ],
    backupCandidateIds: ['l1', 'l2'],
  })
  const sources = new Set(['p1'])
  return { tree, sources }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('computeRecoveryPlan', () => {
  // ── Budget = 0 ────────────────────────────────────────────────────────────

  it('returns empty steps when budget is 0', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 0)
    expect(plan.steps).toHaveLength(0)
    expect(plan.reason).toBeNull()
  })

  it('returns empty steps when budget is negative', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1'], -1)
    expect(plan.steps).toHaveLength(0)
  })

  // ── No improvement available ───────────────────────────────────────────────

  it('returns empty steps and reason when no candidate improves reachability', () => {
    // Both persons non-failed, link already active — no room for gain
    const tree = makeTree({
      persons: [
        { id: 'p1', label: 'Alice', failed: false, isSource: true,  position: { x: 0, y: 0 } },
        { id: 'p2', label: 'Bob',   failed: false, isSource: false, position: { x: 1, y: 0 } },
      ],
      links: [
        // Already active — activating it as a "backup" won't change anything
        { id: 'l1', source: 'p1', target: 'p2', channel: 'Phone', failed: false, isBackup: false },
      ],
    })
    const sources = new Set(['p1'])
    // l1 is already active, so gain will be 0
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 5)
    expect(plan.steps).toHaveLength(0)
    expect(plan.reason).toBe('no improvement available')
  })

  it('sets reason when candidate list is empty', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, [], 5)
    expect(plan.steps).toHaveLength(0)
    expect(plan.reason).toBe('no improvement available')
  })

  // ── Single candidate ───────────────────────────────────────────────────────

  it('activates the single candidate and records the step', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 1)
    expect(plan.steps).toHaveLength(1)
    expect(plan.steps[0].linkId).toBe('l1')
    expect(plan.steps[0].marginalGain).toBeGreaterThan(0)
    expect(plan.reason).toBeNull()
  })

  it('projected reachability increases after activating the single candidate', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 1)
    // Before: l1 is failed so reachability = 0; after: p2 is reachable = 1
    expect(plan.projectedReachability).toBeGreaterThan(0)
  })

  // ── Budget exhaustion ──────────────────────────────────────────────────────

  it('stops when budget is exhausted', () => {
    const { tree, sources } = threePersonChainTree()
    // Budget of 1 — only the best candidate should be activated
    const plan = computeRecoveryPlan(tree, sources, ['l1', 'l2'], 1)
    expect(plan.steps).toHaveLength(1)
    expect(plan.reason).toBeNull()
  })

  it('activates both candidates when budget allows', () => {
    const { tree, sources } = threePersonChainTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1', 'l2'], 2)
    expect(plan.steps).toHaveLength(2)
    expect(plan.reason).toBeNull()
    // Both link IDs must appear in the steps
    const activatedIds = plan.steps.map((s) => s.linkId)
    expect(activatedIds).toContain('l1')
    expect(activatedIds).toContain('l2')
  })

  // ── CP-5A: feasibility ─────────────────────────────────────────────────────

  it('CP-5A: every step linkId is from the candidate list', () => {
    const { tree, sources } = threePersonChainTree()
    const candidates = ['l1', 'l2']
    const plan = computeRecoveryPlan(tree, sources, candidates, 5)
    for (const step of plan.steps) {
      expect(candidates).toContain(step.linkId)
    }
  })

  // ── CP-5B: budget compliance ───────────────────────────────────────────────

  it('CP-5B: steps.length never exceeds budget', () => {
    const { tree, sources } = threePersonChainTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1', 'l2'], 1)
    expect(plan.steps.length).toBeLessThanOrEqual(1)
  })

  // ── CP-5C: monotone recovery ───────────────────────────────────────────────

  it('CP-5C: projectedReachability >= pre-recovery reachability', () => {
    const { tree, sources } = twoPersonFailedTree()
    // Pre-recovery reachability (all links failed): 0
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 1)
    expect(plan.projectedReachability).toBeGreaterThanOrEqual(0)
  })

  // ── CP-5D: idempotence ─────────────────────────────────────────────────────

  it('CP-5D: same inputs produce the same plan on two calls', () => {
    const { tree, sources } = threePersonChainTree()
    const plan1 = computeRecoveryPlan(tree, sources, ['l1', 'l2'], 2)
    const plan2 = computeRecoveryPlan(tree, sources, ['l1', 'l2'], 2)
    expect(plan1.steps).toEqual(plan2.steps)
    expect(plan1.projectedReachability).toBe(plan2.projectedReachability)
    expect(plan1.reason).toBe(plan2.reason)
  })

  // ── Immutability ───────────────────────────────────────────────────────────

  it('does not mutate the input simulatedTree', () => {
    const { tree, sources } = twoPersonFailedTree()
    const linkBefore = JSON.stringify(tree.links)
    computeRecoveryPlan(tree, sources, ['l1'], 1)
    expect(JSON.stringify(tree.links)).toBe(linkBefore)
  })

  // ── Lexicographic tie-break ────────────────────────────────────────────────

  it('breaks ties by lexicographically smaller linkId', () => {
    // Both l-a and l-b connect p1→p3 (parallel links) so they yield the same gain.
    const tree = makeTree({
      persons: [
        { id: 'p1', label: 'Alice', failed: false, isSource: true,  position: { x: 0, y: 0 } },
        { id: 'p3', label: 'Carol', failed: false, isSource: false, position: { x: 1, y: 0 } },
      ],
      links: [
        { id: 'l-b', source: 'p1', target: 'p3', channel: 'Phone', failed: true, isBackup: true },
        { id: 'l-a', source: 'p1', target: 'p3', channel: 'SMS',   failed: true, isBackup: true },
      ],
    })
    const sources = new Set(['p1'])
    const plan = computeRecoveryPlan(tree, sources, ['l-b', 'l-a'], 1)
    // 'l-a' < 'l-b' lexicographically
    expect(plan.steps[0].linkId).toBe('l-a')
  })

  // ── reason null when steps are present ────────────────────────────────────

  it('reason is null when at least one step was produced', () => {
    const { tree, sources } = twoPersonFailedTree()
    const plan = computeRecoveryPlan(tree, sources, ['l1'], 1)
    expect(plan.steps.length).toBeGreaterThan(0)
    expect(plan.reason).toBeNull()
  })
})
