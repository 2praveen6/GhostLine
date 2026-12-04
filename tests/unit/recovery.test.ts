import { describe, it, expect } from 'vitest'
import {
  applyRecoveryPlan,
  computeRecoveryPlan,
  evaluateCandidates,
  summarizeResilience,
} from '@/engine/recovery'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import type { ChannelType, Connection, LabeledScenario, Network, Person } from '@/types'

const person = (id: string, role: Person['role'] = 'member'): Person => ({
  id,
  name: id,
  role,
  available: true,
  position: { x: 0, y: 0 },
})
const conn = (
  id: string,
  from: string,
  to: string,
  channel: ChannelType,
  isBackup = false,
): Connection => ({ id, from, to, channel, isBackup })
const scenario = (
  id: string,
  f: Partial<{ p: string[]; ch: ChannelType[]; c: string[] }>,
): LabeledScenario => ({
  id,
  label: id,
  failures: {
    unavailablePersonIds: f.p ?? [],
    failedChannels: f.ch ?? [],
    failedConnectionIds: f.c ?? [],
  },
})

// c -> a (Phone), a -> b (SMS), c -> d (Phone). x has no links at all.
const makeNet = (): Network => ({
  id: 'n',
  name: 'n',
  people: [person('c', 'coordinator'), person('a'), person('b'), person('d'), person('e'), person('x')],
  connections: [
    conn('p1', 'c', 'a', 'Phone'),
    conn('p2', 'a', 'b', 'SMS'),
    conn('p3', 'c', 'd', 'Phone'),
    conn('b1', 'c', 'b', 'Radio', true),
    conn('b2', 'a', 'e', 'Radio', true),
    conn('b3', 'd', 'e', 'Radio', true),
  ],
})
const S1 = scenario('s1', { p: ['a'] })
const S2 = scenario('s2', { ch: ['SMS'] })

describe('computeRecoveryPlan', () => {
  it('zero budget yields no steps and recovered equals baseline', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 0)
    expect(plan.steps).toEqual([])
    expect(plan.stopReason).toBe('ZERO_BUDGET')
    expect(plan.recovered).toEqual(plan.baseline)
    for (const o of plan.outcomes) expect(o.recoveredReached).toBe(o.baselineReached)
  })

  it('helps multiple scenarios, sums gain, and summarises resilience', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 2)
    expect(plan.steps.map((s) => s.connectionId)).toEqual(['b1', 'b3'])
    expect(plan.steps[0].gain).toBe(2)
    expect(plan.steps[0].scenariosHelped).toEqual(['s1', 's2'])
    expect(plan.steps[0].newlyReachedByScenario).toEqual({ s1: ['b'], s2: ['b'] })
    expect(plan.steps[1].gain).toBe(2)
    expect(plan.baseline.average).toBeCloseTo((0.25 + 0.4) / 2)
    expect(plan.baseline.worst).toBeCloseTo(0.25)
    expect(plan.recovered.average).toBeCloseTo((0.75 + 0.8) / 2)
    expect(plan.recovered.worst).toBeCloseTo(0.75)
    expect(plan.recovered.worstScenarioId).toBe('s1')
  })

  it('rejects infeasible candidates with the right reason and never selects them', () => {
    const net = makeNet()
    net.connections.push(
      conn('s', 'c', 'c', 'Radio', true),
      conn('m', 'c', 'zz', 'Radio', true),
      conn('dp', 'c', 'a', 'Radio', true),
      conn('nu', 'c', 'x', 'Radio', true),
      conn('dq', 'd', 'e', 'SMS', true),
    )
    const scenarios = [scenario('u', { p: ['x'] })]
    const ids = ['b1', 'b1', 'p1', 'nope', 's', 'm', 'dp', 'nu', 'b3', 'dq']
    const { feasible, rejected } = evaluateCandidates(net, ids, scenarios)
    const reasons = Object.fromEntries(rejected.map((r) => [r.connectionId, r.reason]))
    expect(reasons).toEqual({
      b1: 'DUPLICATE_CANDIDATE',
      p1: 'NOT_BACKUP',
      nope: 'UNKNOWN_CONNECTION',
      s: 'SELF_LOOP',
      m: 'MISSING_ENDPOINT',
      dp: 'DUPLICATE_OF_PRIMARY',
      nu: 'NEVER_USABLE',
      dq: 'DUPLICATE_OF_PRIMARY',
    })
    expect(feasible).toEqual(['b1', 'b3'])
    const plan = computeRecoveryPlan(net, scenarios, 10, ids)
    const rejectedIds = new Set(rejected.map((r) => r.connectionId))
    for (const s of plan.steps) expect(rejectedIds.has(s.connectionId)).toBe(false)
  })

  it('is deterministic and breaks ties by smallest id regardless of input order', () => {
    const net = makeNet()
    const a = computeRecoveryPlan(net, [S1, S2], 1, ['b3', 'b1'])
    const b = computeRecoveryPlan(net, [S1, S2], 1, ['b1', 'b3'])
    expect(a).toEqual(b)
    expect(a.steps[0].connectionId).toBe('b1') // b1 and b3 both gain 2
  })

  it('does not mutate the network or scenarios', () => {
    const net = makeNet()
    const scenarios = [S1, S2]
    const nBefore = JSON.stringify(net)
    const sBefore = JSON.stringify(scenarios)
    const plan = computeRecoveryPlan(net, scenarios, 2)
    const applied = applyRecoveryPlan(
      net,
      plan.steps.map((s) => s.connectionId),
    )
    expect(JSON.stringify(net)).toBe(nBefore)
    expect(JSON.stringify(scenarios)).toBe(sBefore)
    expect(applied.connections.find((c) => c.id === 'b1')?.isBackup).toBe(false)
    expect(applied.connections.find((c) => c.id === 'b2')?.isBackup).toBe(true)
    expect(applied).not.toBe(net)
  })

  it('never reduces reachability, including on sample scenarios', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 3)
    for (const o of plan.outcomes) expect(o.recoveredReached).toBeGreaterThanOrEqual(o.baselineReached)

    for (const sample of SAMPLE_SCENARIOS) {
      const network = sample.build()
      const scenarios = [
        scenario('a', { p: [network.people[1].id] }),
        scenario('b', { ch: ['Phone'] }),
        scenario('c', { p: [network.people[2].id, network.people[4].id], ch: ['SMS'] }),
      ]
      const p = computeRecoveryPlan(network, scenarios, 3)
      expect(p.steps.length).toBeLessThanOrEqual(3)
      for (const o of p.outcomes) {
        expect(o.recoveredReached).toBeGreaterThanOrEqual(o.baselineReached)
      }
    }
  })

  it('respects the budget and reports BUDGET_EXHAUSTED when more candidates help', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 1)
    expect(plan.steps).toHaveLength(1)
    expect(plan.stopReason).toBe('BUDGET_EXHAUSTED')
    expect(computeRecoveryPlan(makeNet(), [S1, S2], 1e9).budget).toBe(500)
    expect(computeRecoveryPlan(makeNet(), [S1, S2], Number.NaN).stopReason).toBe('ZERO_BUDGET')
  })

  it('stops with NO_IMPROVEMENT when budget exceeds useful candidates', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 10)
    expect(plan.stopReason).toBe('NO_IMPROVEMENT')
    expect(plan.steps.length).toBeLessThan(10)
  })

  it('reports members no permitted backup can reach as unrecoverable', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 5)
    for (const o of plan.outcomes) {
      expect(o.unrecoverable).toContain('x')
      expect(o.stillIsolated).toContain('x')
    }
  })

  it('reports NO_CANDIDATES when nothing is feasible', () => {
    const net = makeNet()
    net.connections = net.connections.filter((c) => !c.isBackup)
    expect(computeRecoveryPlan(net, [S1], 3).stopReason).toBe('NO_CANDIDATES')
  })

  it('never recommends non-backup connections even when passed as candidates', () => {
    const plan = computeRecoveryPlan(makeNet(), [S1, S2], 5, ['p1', 'p2', 'p3'])
    expect(plan.steps).toEqual([])
    expect(plan.feasibleCandidateIds).toEqual([])
    expect(plan.stopReason).toBe('NO_CANDIDATES')
  })

  it('feasible backups that reach nobody yield NO_IMPROVEMENT with no fabricated steps', () => {
    const net: Network = {
      id: 'n',
      name: 'n',
      people: [person('c', 'coordinator'), person('a'), person('x'), person('y')],
      connections: [conn('p1', 'c', 'a', 'Phone'), conn('b1', 'x', 'y', 'Radio', true)],
    }
    const plan = computeRecoveryPlan(net, [scenario('s', { ch: ['SMS'] })], 3)
    expect(plan.feasibleCandidateIds).toEqual(['b1'])
    expect(plan.steps).toEqual([])
    expect(plan.stopReason).toBe('NO_IMPROVEMENT')
    expect(plan.outcomes[0].unrecoverable).toEqual(['x', 'y'])
    expect(plan.outcomes[0].recoveredReached).toBe(plan.outcomes[0].baselineReached)
  })

  it('handles no scenarios', () => {
    const plan = computeRecoveryPlan(makeNet(), [], 3)
    expect(plan.stopReason).toBe('NO_SCENARIOS')
    expect(plan.steps).toEqual([])
    expect(plan.baseline.average).toBeNull()
  })

  it('handles zero eligible people with null reachability', () => {
    const net: Network = { id: 'n', name: 'n', people: [person('c', 'coordinator')], connections: [] }
    const plan = computeRecoveryPlan(net, [scenario('z', {})], 2)
    expect(plan.outcomes[0].baselineReachability).toBeNull()
    expect(plan.outcomes[0].recoveredReachability).toBeNull()
    expect(plan.baseline).toEqual({ average: null, worst: null, worstScenarioId: null })
    expect(plan.recovered.worst).toBeNull()
  })
})

describe('summarizeResilience', () => {
  it('ignores nulls and picks the first worst id', () => {
    expect(summarizeResilience([null, 0.5, 0.5, 1], ['a', 'b', 'c', 'd'])).toEqual({
      average: (0.5 + 0.5 + 1) / 3,
      worst: 0.5,
      worstScenarioId: 'b',
    })
    expect(summarizeResilience([], [])).toEqual({ average: null, worst: null, worstScenarioId: null })
  })
})
