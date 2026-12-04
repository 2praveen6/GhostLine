import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { multiSourceBFS } from '@/engine/reachability'
import type { FailureScenario, Network } from '@/types'
import { CHANNELS, reachInputArb, type ReachInput } from './arbitraries'

const CFG = { seed: 42, numRuns: 100 }

/** Independent reference: edges that may carry a message under the given failures. */
function activeEdges(i: ReachInput): Array<[string, string]> {
  const { network, failures, activeBackupIds } = i
  const ok = new Map(
    network.people.map((p) => [p.id, p.available && !failures.unavailablePersonIds.includes(p.id)]),
  )
  return network.connections
    .filter(
      (c) =>
        c.from !== c.to &&
        !failures.failedConnectionIds.includes(c.id) &&
        !failures.failedChannels.includes(c.channel) &&
        (!c.isBackup || activeBackupIds.includes(c.id)) &&
        ok.get(c.from) === true &&
        ok.get(c.to) === true,
    )
    .map((c): [string, string] => [c.from, c.to])
}

/** Naive repeated-relaxation fixpoint of hop depth. */
function referenceDepth(i: ReachInput): Map<string, number> {
  const ok = (id: string): boolean => {
    const p = i.network.people.find((x) => x.id === id)
    return !!p && p.available && !i.failures.unavailablePersonIds.includes(id)
  }
  const depth = new Map<string, number>()
  for (const p of i.network.people) if (p.role === 'coordinator' && ok(p.id)) depth.set(p.id, 0)
  const edges = activeEdges(i)
  let changed = true
  while (changed) {
    changed = false
    for (const [f, t] of edges) {
      const df = depth.get(f)
      if (df === undefined) continue
      const dt = depth.get(t)
      if (dt === undefined || df + 1 < dt) {
        depth.set(t, df + 1)
        changed = true
      }
    }
  }
  return depth
}

const run = (i: ReachInput) => multiSourceBFS(i.network, i.failures, new Set(i.activeBackupIds))
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

describe('reachability properties', () => {
  // Feature: ghostline, Property: reachability bounds and partition
  it('reachability is in [0,1] or null, and reached/isolated partition the eligible set', () => {
    fc.assert(
      fc.property(reachInputArb, (i) => {
        const r = run(i)
        if (r.reachability === null) expect(r.eligibleCount).toBe(0)
        else {
          expect(r.eligibleCount).toBeGreaterThan(0)
          expect(r.reachability).toBeGreaterThanOrEqual(0)
          expect(r.reachability).toBeLessThanOrEqual(1)
          expect(r.reachability).toBe(r.reachedCount / r.eligibleCount)
        }
        const reached = new Set(r.reached)
        const isolated = new Set(r.isolated)
        expect(reached.size).toBe(r.reached.length)
        expect(isolated.size).toBe(r.isolated.length)
        for (const id of reached) expect(isolated.has(id)).toBe(false)
        for (const id of r.sources) expect(reached.has(id) || isolated.has(id)).toBe(false)
        const eligible = i.network.people
          .filter((p) => p.available && !i.failures.unavailablePersonIds.includes(p.id))
          .map((p) => p.id)
          .filter((id) => !r.sources.includes(id))
          .sort()
        expect([...r.reached, ...r.isolated].sort()).toEqual(eligible)
        expect(r.eligibleCount).toBe(eligible.length)
        expect(r.reachedCount).toBe(r.reached.length)
      }),
      CFG,
    )
  })

  // Feature: ghostline, Property: BFS completeness against naive reference
  it('reached set and depths match a naive fixpoint reference', () => {
    fc.assert(
      fc.property(reachInputArb, (i) => {
        const r = run(i)
        const ref = referenceDepth(i)
        const expectedReached = [...ref.keys()].filter((id) => !r.sources.includes(id)).sort()
        expect(r.reached).toEqual(expectedReached)
        for (const [id, d] of ref) expect(r.depth[id]).toBe(d)
        expect(Object.keys(r.depth).sort()).toEqual([...ref.keys()].sort())
      }),
      CFG,
    )
  })

  // Feature: ghostline, Property: depth is one more than the minimum active predecessor
  it('each reached member has depth 1 + min depth of an active predecessor', () => {
    fc.assert(
      fc.property(reachInputArb, (i) => {
        const r = run(i)
        const edges = activeEdges(i)
        for (const id of r.reached) {
          const preds = edges
            .filter(([, t]) => t === id)
            .map(([f]) => r.depth[f])
            .filter((d) => d !== undefined)
          expect(preds.length).toBeGreaterThan(0)
          expect(r.depth[id]).toBe(1 + Math.min(...preds))
        }
      }),
      CFG,
    )
  })

  // Feature: ghostline, Property: monotone failure
  it('adding a failure never enlarges the reached set', () => {
    const extraArb = fc.record({
      kind: fc.constantFrom('person', 'channel', 'connection'),
      sel: fc.nat(100),
    })
    fc.assert(
      fc.property(reachInputArb, extraArb, (i, extra) => {
        const before = run(i)
        const f: FailureScenario = clone(i.failures)
        const people = i.network.people
        if (extra.kind === 'person' && people.length > 0) {
          f.unavailablePersonIds.push(people[extra.sel % people.length].id)
        } else if (extra.kind === 'channel') {
          f.failedChannels.push(CHANNELS[extra.sel % CHANNELS.length])
        } else if (i.network.connections.length > 0) {
          f.failedConnectionIds.push(i.network.connections[extra.sel % i.network.connections.length].id)
        }
        const after = run({ ...i, failures: f })
        const eligibleAfter = new Set([...after.reached, ...after.isolated])
        const reachedBefore = new Set(before.reached)
        for (const id of after.reached) expect(reachedBefore.has(id)).toBe(true)
        const stillEligibleBefore = before.reached.filter((id) => eligibleAfter.has(id)).length
        expect(after.reachedCount).toBeLessThanOrEqual(stillEligibleBefore)
        expect(after.reachedCount).toBeLessThanOrEqual(before.reachedCount)
      }),
      CFG,
    )
  })

  // Feature: ghostline, Property: extra coordinator never hurts others
  it('promoting an available member to coordinator never reduces reach of the others', () => {
    fc.assert(
      fc.property(reachInputArb, fc.nat(100), (i, sel) => {
        const candidates = i.network.people.filter(
          (p) =>
            p.role === 'member' && p.available && !i.failures.unavailablePersonIds.includes(p.id),
        )
        fc.pre(candidates.length > 0)
        const m = candidates[sel % candidates.length]
        const before = run(i)
        const promoted: Network = clone(i.network)
        promoted.people.find((p) => p.id === m.id)!.role = 'coordinator'
        const after = run({ ...i, network: promoted })
        const afterReached = new Set(after.reached)
        for (const id of before.reached) {
          if (id !== m.id) expect(afterReached.has(id)).toBe(true)
        }
        expect(after.sources).toContain(m.id)
      }),
      CFG,
    )
  })

  // Feature: ghostline, Property: purity and determinism
  it('does not mutate inputs and is deterministic', () => {
    fc.assert(
      fc.property(reachInputArb, (i) => {
        const snapshot = JSON.stringify(i)
        const a = run(i)
        const b = run(i)
        expect(JSON.stringify(i)).toBe(snapshot)
        expect(a).toEqual(b)
      }),
      CFG,
    )
  })
})
