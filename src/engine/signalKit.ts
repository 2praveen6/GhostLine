import type {
  ChannelType,
  FailureScenario,
  LabeledScenario,
  Network,
  SignalKit,
  SignalKitRoute,
} from '@/types'
import { EMPTY_FAILURES, isConnectionActive } from './failures'
import { multiSourceBFS } from './reachability'
import { computeRecoveryPlan } from './recovery'
import { splitCriticality } from './stressTest'

export const SIGNAL_KIT_LIMITATIONS: readonly string[] = [
  'This is a simulation only. No real alerts, calls or messages are sent.',
  'Results assume the listed people and channels behave exactly as entered.',
  'The model does not cover timing, message content, battery, signal coverage or human error.',
  'Results are not a guarantee of real-world delivery or outcomes.',
  'Names and structure are fictional sample data unless you entered your own.',
  'Review this plan and run drills regularly.',
]

const CRITICAL_LIMIT = 5

/**
 * Composes existing engine functions into a printable plan.
 * Pure: inputs are not mutated.
 */
export function buildSignalKit(
  network: Network,
  failures: FailureScenario,
  budget: number,
  scenarios: LabeledScenario[],
  generatedAt: Date,
): SignalKit {
  const nameOf = (id: string): string => network.people.find((p) => p.id === id)?.name ?? id
  const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

  // Baseline call-out tree: no failures, no backups.
  const base = multiSourceBFS(network, EMPTY_FAILURES)
  const routes: SignalKitRoute[] = base.reached.map((id) => {
    const depth = base.depth[id]
    const incoming = network.connections.filter(
      (c) =>
        !c.isBackup &&
        c.to === id &&
        isConnectionActive(c, network, EMPTY_FAILURES) &&
        base.depth[c.from] === depth - 1,
    )
    const channels = [...new Set(incoming.map((c) => c.channel))].sort() as ChannelType[]
    const contactedBy = [...new Set(incoming.map((c) => nameOf(c.from)))].sort(byName)
    return { personId: id, name: nameOf(id), depth, contactedBy, channels }
  })
  routes.sort((a, b) => a.depth - b.depth || byName(a.name, b.name))

  const plan = computeRecoveryPlan(network, scenarios, budget)
  const recommended = new Set(plan.steps.map((s) => s.connectionId))
  const approvedBackups = network.connections
    .filter((c) => c.isBackup)
    .map((c) => ({
      id: c.id,
      fromName: nameOf(c.from),
      toName: nameOf(c.to),
      channel: c.channel,
      recommended: recommended.has(c.id),
    }))

  const first = plan.outcomes[0]
  const worstId = plan.recovered.worstScenarioId
  void failures // current failures only matter through the supplied scenarios

  return {
    title: network.name,
    generatedAt: generatedAt.toISOString(),
    coordinators: network.people
      .filter((p) => p.role === 'coordinator')
      .map((p) => ({ id: p.id, name: p.name, available: p.available })),
    routes,
    unreachedAtBaseline: base.isolated.map(nameOf).sort(byName),
    approvedBackups,
    resilience: {
      baselineReachability: first ? first.baselineReachability : null,
      recoveredReachability: first ? first.recoveredReachability : null,
      averageBaseline: plan.baseline.average,
      averageRecovered: plan.recovered.average,
      worstBaseline: plan.baseline.worst,
      worstRecovered: plan.recovered.worst,
      worstScenarioLabel: worstId
        ? plan.outcomes.find((o) => o.scenarioId === worstId)?.label ?? null
        : null,
      scenarios: plan.outcomes.map((o) => ({
        label: o.label,
        baselineReachability: o.baselineReachability,
        recoveredReachability: o.recoveredReachability,
        unrecoverable: o.unrecoverable.map(nameOf),
      })),
    },
    criticalMembers: splitCriticality(network, EMPTY_FAILURES).members.slice(0, CRITICAL_LIMIT),
    limitations: [...SIGNAL_KIT_LIMITATIONS],
  }
}
