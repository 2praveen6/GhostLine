import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { rankCriticalMembers } from '@/engine/stressTest'
import { reachInputArb } from './arbitraries'

// Feature: ghostline, Property: criticality ranking invariants
describe('criticality properties', () => {
  it('drop in [0,1], newlyIsolated >= 0, sorted by comparator, pure', () => {
    fc.assert(
      fc.property(reachInputArb, ({ network, failures }) => {
        const snapshot = JSON.stringify({ network, failures })
        const ranked = rankCriticalMembers(network, failures)
        expect(JSON.stringify({ network, failures })).toBe(snapshot)
        expect(rankCriticalMembers(network, failures)).toEqual(ranked)

        const available = network.people.filter(
          (p) => p.available && !failures.unavailablePersonIds.includes(p.id),
        )
        expect(ranked.map((m) => m.personId).sort()).toEqual(available.map((p) => p.id).sort())

        for (const m of ranked) {
          expect(m.drop).toBeGreaterThanOrEqual(0)
          expect(m.drop).toBeLessThanOrEqual(1)
          expect(m.newlyIsolated).toBeGreaterThanOrEqual(0)
          expect(Number.isInteger(m.newlyIsolated)).toBe(true)
          if (m.reachabilityWithout !== null) {
            expect(m.reachabilityWithout).toBeGreaterThanOrEqual(0)
            expect(m.reachabilityWithout).toBeLessThanOrEqual(1)
          }
        }
        for (let k = 1; k < ranked.length; k++) {
          const a = ranked[k - 1]
          const b = ranked[k]
          const cmp =
            b.newlyIsolated - a.newlyIsolated ||
            b.drop - a.drop ||
            (a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0)
          expect(cmp).toBeLessThanOrEqual(0)
        }
      }),
      { seed: 42, numRuns: 100 },
    )
  })
})
