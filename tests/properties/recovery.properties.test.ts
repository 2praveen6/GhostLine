import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { computeRecoveryPlan } from '@/engine/recovery'
import { recoveryInputArb as inputArb } from './arbitraries'

// Feature: ghostline, Property: recovery invariants

describe('recovery properties', () => {
  it('upholds recovery invariants', () => {
    fc.assert(
      fc.property(inputArb, ({ network, scenarios, budget }) => {
        const nBefore = JSON.stringify(network)
        const sBefore = JSON.stringify(scenarios)
        const plan = computeRecoveryPlan(network, scenarios, budget)

        const feasible = new Set(plan.feasibleCandidateIds)
        for (const s of plan.steps) expect(feasible.has(s.connectionId)).toBe(true)
        expect(plan.steps.length).toBeLessThanOrEqual(budget)
        for (const o of plan.outcomes) {
          expect(o.recoveredReached).toBeGreaterThanOrEqual(o.baselineReached)
        }
        expect(JSON.stringify(network)).toBe(nBefore)
        expect(JSON.stringify(scenarios)).toBe(sBefore)
        expect(computeRecoveryPlan(network, scenarios, budget)).toEqual(plan)
      }),
      { seed: 42, numRuns: 100 },
    )
  })
})
