import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { computeRecoveryPlan } from '@/engine/recovery'
import type { ChannelType, Connection, LabeledScenario, Network } from '@/types'

// Feature: ghostline, Property: recovery invariants

const CHANNELS: ChannelType[] = ['Phone', 'SMS', 'Email', 'Radio']

interface Input {
  network: Network
  scenarios: LabeledScenario[]
  budget: number
}

const inputArb: fc.Arbitrary<Input> = fc
  .integer({ min: 2, max: 8 })
  .chain((n) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`)
    const idArb = fc.constantFrom(...ids)
    const edgeArb = fc.record({
      from: idArb,
      to: idArb,
      channel: fc.constantFrom(...CHANNELS),
      isBackup: fc.boolean(),
    })
    const scenarioArb = fc.record({
      p: fc.subarray(ids),
      ch: fc.subarray(CHANNELS),
    })
    return fc.record({
      roles: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      edges: fc.array(edgeArb, { maxLength: 20 }),
      scenarios: fc.array(scenarioArb, { minLength: 1, maxLength: 3 }),
      budget: fc.integer({ min: 0, max: 6 }),
    }).map(({ roles, edges, scenarios, budget }): Input => {
      const connections: Connection[] = edges.map((e, i) => ({ id: `c${String(i).padStart(2, '0')}`, ...e }))
      return {
        network: {
          id: 'n',
          name: 'n',
          people: ids.map((id, i) => ({
            id,
            name: id,
            role: i === 0 || roles[i] ? 'coordinator' : 'member',
            available: true,
            position: { x: 0, y: 0 },
          })),
          connections,
        },
        scenarios: scenarios.map((s, i) => ({
          id: `s${i}`,
          label: `s${i}`,
          failures: {
            unavailablePersonIds: s.p,
            failedChannels: s.ch,
            failedConnectionIds: [],
          },
        })),
        budget,
      }
    })
  })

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
