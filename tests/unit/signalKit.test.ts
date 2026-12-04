import { describe, expect, it } from 'vitest'
import type { FailureScenario, LabeledScenario, Network } from '@/types'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { buildSignalKit } from '@/engine/signalKit'
import { EMPTY_FAILURES } from '@/engine/failures'
import { multiSourceBFS } from '@/engine/reachability'
import { computeRecoveryPlan } from '@/engine/recovery'
import { rankCriticalMembers } from '@/engine/stressTest'
import { buildScenarioOptions } from '@/store/revivalScenarios'
import { formatPercent } from '@/utils/format'

const NOW = new Date('2026-01-01T10:00:00Z')

function person(id: string, role: 'coordinator' | 'member', available = true) {
  return { id, name: id.toUpperCase(), role, available, position: { x: 0, y: 0 } }
}

const handBuilt: Network = {
  id: 'h',
  name: 'Hand',
  people: [person('a', 'coordinator'), person('b', 'member'), person('c', 'member'), person('d', 'member')],
  connections: [
    { id: 'c-1', from: 'a', to: 'b', channel: 'Phone', isBackup: false },
    { id: 'c-2', from: 'b', to: 'c', channel: 'SMS', isBackup: false },
    { id: 'c-3', from: 'a', to: 'd', channel: 'Radio', isBackup: true },
  ],
}

function scenariosFor(n: Network): LabeledScenario[] {
  return buildScenarioOptions(n, EMPTY_FAILURES).slice(0, 4)
}

const cases: Array<[string, Network]> = [
  ...SAMPLE_SCENARIOS.map((s): [string, Network] => [s.name, s.build()]),
  ['hand-built', handBuilt],
]

describe('buildSignalKit', () => {
  cases.forEach(([name, net]) => {
    describe(name, () => {
      const scenarios = scenariosFor(net)
      const kit = buildSignalKit(net, EMPTY_FAILURES, 3, scenarios, NOW)
      const nameOf = (id: string) => net.people.find((p) => p.id === id)?.name

      it('lists coordinators by role', () => {
        const expected = net.people.filter((p) => p.role === 'coordinator').map((p) => p.id)
        expect(kit.coordinators.map((c) => c.id)).toEqual(expected)
      })

      it('route depths match BFS and predecessors are real', () => {
        const bfs = multiSourceBFS(net, EMPTY_FAILURES)
        expect(kit.routes.map((r) => r.personId).sort()).toEqual([...bfs.reached].sort())
        for (const r of kit.routes) {
          expect(r.depth).toBe(bfs.depth[r.personId])
          expect(r.contactedBy.length).toBeGreaterThan(0)
          for (const who of r.contactedBy) {
            const pred = net.connections.find(
              (c) => c.to === r.personId && !c.isBackup && nameOf(c.from) === who,
            )
            expect(pred).toBeDefined()
          }
        }
        const sorted = [...kit.routes].sort((a, b) => a.depth - b.depth || (a.name < b.name ? -1 : 1))
        expect(kit.routes).toEqual(sorted)
        expect(kit.unreachedAtBaseline).toHaveLength(bfs.isolated.length)
      })

      it('approved backups equal all backup connections with plan flags', () => {
        const plan = computeRecoveryPlan(net, scenarios, 3)
        const stepIds = new Set(plan.steps.map((s) => s.connectionId))
        const backups = net.connections.filter((c) => c.isBackup)
        expect(kit.approvedBackups.map((b) => b.id)).toEqual(backups.map((c) => c.id))
        for (const b of kit.approvedBackups) expect(b.recommended).toBe(stepIds.has(b.id))
      })

      it('resilience matches engine outputs', () => {
        const plan = computeRecoveryPlan(net, scenarios, 3)
        expect(kit.resilience.averageBaseline).toBe(plan.baseline.average)
        expect(kit.resilience.averageRecovered).toBe(plan.recovered.average)
        expect(kit.resilience.worstBaseline).toBe(plan.baseline.worst)
        expect(kit.resilience.worstRecovered).toBe(plan.recovered.worst)
        expect(kit.resilience.baselineReachability).toBe(plan.outcomes[0].baselineReachability)
        expect(kit.resilience.recoveredReachability).toBe(plan.outcomes[0].recoveredReachability)
        expect(kit.resilience.scenarios.map((s) => s.label)).toEqual(plan.outcomes.map((o) => o.label))
      })

      it('takes the five highest-ranked members without counting coordinators', () => {
        const memberIds = new Set(net.people.filter((p) => p.role === 'member').map((p) => p.id))
        const expected = rankCriticalMembers(net, EMPTY_FAILURES)
          .filter((result) => memberIds.has(result.personId))
          .slice(0, 5)
        expect(kit.criticalMembers).toEqual(expected)
      })
    })
  })

  it('yields null / N/A when nobody is eligible', () => {
    const net: Network = { id: 'e', name: 'Empty', people: [person('a', 'coordinator')], connections: [] }
    const kit = buildSignalKit(net, EMPTY_FAILURES, 2, scenariosFor(net), NOW)
    expect(kit.resilience.baselineReachability).toBeNull()
    expect(kit.resilience.averageRecovered).toBeNull()
    expect(formatPercent(kit.resilience.baselineReachability)).toBe('N/A')
    expect(formatPercent(0.857)).toBe('85.7%')
  })

  it('includes honest limitations', () => {
    const kit = buildSignalKit(handBuilt, EMPTY_FAILURES, 1, [], NOW)
    expect(kit.limitations.length).toBeGreaterThan(0)
    expect(kit.limitations.join(' ')).toMatch(/not a guarantee/i)
    expect(kit.generatedAt).toBe(NOW.toISOString())
  })

  it('does not mutate its inputs', () => {
    const net = structuredClone(handBuilt)
    const failures: FailureScenario = {
      unavailablePersonIds: ['b'],
      failedChannels: ['SMS'],
      failedConnectionIds: [],
    }
    const scenarios = scenariosFor(net)
    const snap = structuredClone({ net, failures, scenarios })
    buildSignalKit(net, failures, 2, scenarios, NOW)
    expect({ net, failures, scenarios }).toEqual(snap)
  })
})
