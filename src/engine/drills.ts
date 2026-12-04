import type {
  DiagnosisCheck,
  DrillDefinition,
  DrillReport,
  FailureScenario,
  Network,
  NamedMember,
} from '@/types'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { EMPTY_FAILURES } from './failures'
import { communicationDepth, multiSourceBFS } from './reachability'
import { computeRecoveryPlan } from './recovery'
import { rankCriticalMembers } from './stressTest'

export const DRILL_STEPS = ['brief', 'failure', 'diagnose', 'revive', 'debrief'] as const

const failureOf = (personIds: string[], channels: FailureScenario['failedChannels']): FailureScenario => ({
  unavailablePersonIds: personIds,
  failedChannels: channels,
  failedConnectionIds: [],
})

export const DRILLS: readonly DrillDefinition[] = [
  {
    id: 'key-relay-unavailable',
    title: 'Key relay unavailable',
    scenarioId: 'small-school',
    intro: 'A member who passes the message on to others cannot be reached. Find out who loses contact.',
    failure: {
      description: 'The most critical non-coordinator member is unavailable.',
      pick: (network: Network): FailureScenario => {
        const roleById = new Map(network.people.map((p) => [p.id, p.role]))
        const top = rankCriticalMembers(network).find((m) => roleById.get(m.personId) !== 'coordinator')
        return top ? failureOf([top.personId], []) : EMPTY_FAILURES
      },
    },
  },
  {
    id: 'sms-outage',
    title: 'SMS outage',
    scenarioId: 'college-department',
    intro: 'The SMS service goes down across the department. Find out who is cut off.',
    failure: {
      description: 'The SMS channel is down.',
      pick: (): FailureScenario => failureOf([], ['SMS']),
    },
  },
  {
    id: 'bridge-failure',
    title: 'Bridge failure',
    scenarioId: 'district-mutual-aid',
    intro: 'The most critical member is unavailable and the Radio channel is down between clusters.',
    failure: {
      description: 'The most critical member is unavailable and the Radio channel is down.',
      pick: (network: Network): FailureScenario => {
        const top = rankCriticalMembers(network)[0]
        return failureOf(top ? [top.personId] : [], ['Radio'])
      },
    },
  },
]

export function getDrill(id: string): DrillDefinition | undefined {
  return DRILLS.find((d) => d.id === id)
}

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** Runs a drill on a fresh sample network. Pure: the user's project network is never touched. */
export function runDrill(def: DrillDefinition, budget: number): DrillReport {
  const scenario = SAMPLE_SCENARIOS.find((s) => s.id === def.scenarioId)
  if (!scenario) throw new Error(`Unknown sample scenario: ${def.scenarioId}`)
  const network = scenario.build()
  const nameById = new Map(network.people.map((p) => [p.id, p.name]))
  const named = (ids: readonly string[]): NamedMember[] =>
    ids.map((id) => ({ id, name: nameById.get(id) ?? id }))

  const failures = def.failure.pick(network)
  const isEmpty =
    failures.unavailablePersonIds.length === 0 &&
    failures.failedChannels.length === 0 &&
    failures.failedConnectionIds.length === 0
  const failureNote = isEmpty
    ? 'No failure could be derived from this network, so nothing was failed in this drill.'
    : null

  const baseline = multiSourceBFS(network)
  const afterFailure = multiSourceBFS(network, failures)
  const baselineReached = new Set(baseline.reached)
  const lost = afterFailure.isolated.filter((id) => baselineReached.has(id))

  const plan = computeRecoveryPlan(
    network,
    [{ id: def.id, label: def.failure.description, failures }],
    budget,
  )
  const outcome = plan.outcomes[0]
  const stillIsolated = outcome ? outcome.stillIsolated : afterFailure.isolated
  const stillSet = new Set(stillIsolated)
  const restored = afterFailure.isolated.filter((id) => !stillSet.has(id))

  return {
    drillId: def.id,
    title: def.title,
    intro: def.intro,
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    failureDescription: def.failure.description,
    failureNote,
    failures,
    network,
    brief: {
      peopleCount: network.people.length,
      coordinatorCount: network.people.filter((p) => p.role === 'coordinator').length,
      eligibleCount: baseline.eligibleCount,
      baselineReachability: baseline.reachability,
      baselineDepth: communicationDepth(baseline),
    },
    failureDetail: {
      unavailable: named(failures.unavailablePersonIds),
      failedChannels: [...failures.failedChannels],
    },
    diagnosis: {
      isolated: named(afterFailure.isolated),
      lostMembers: named(lost),
      depthBefore: communicationDepth(baseline),
      depthAfter: communicationDepth(afterFailure),
      reachabilityAfter: afterFailure.reachability,
      topCritical: rankCriticalMembers(network, failures).slice(0, 3),
    },
    revive: {
      budget: plan.budget,
      steps: plan.steps.map((s) => ({
        connectionId: s.connectionId,
        fromName: nameById.get(s.from) ?? s.from,
        toName: nameById.get(s.to) ?? s.to,
        channel: s.channel,
        gain: s.gain,
        newlyReached: named(s.newlyReachedByScenario[def.id] ?? []),
      })),
      recoveredReachability: outcome ? outcome.recoveredReachability : afterFailure.reachability,
      unrecoverable: named(outcome ? outcome.unrecoverable : afterFailure.isolated),
      stopReason: plan.stopReason,
    },
    debrief: {
      baseline: baseline.reachability,
      afterFailure: afterFailure.reachability,
      recovered: outcome ? outcome.recoveredReachability : afterFailure.reachability,
      membersRestored: named(restored),
      membersStillUnreached: named(stillIsolated),
    },
  }
}

/** Compares the user's guess of members who lose contact with the engine result. */
export function checkDiagnosis(report: DrillReport, selectedIds: readonly string[]): DiagnosisCheck {
  const lost = new Set(report.diagnosis.lostMembers.map((m) => m.id))
  const selected = new Set(selectedIds)
  return {
    correct: [...selected].filter((id) => lost.has(id)).sort(compareIds),
    missed: [...lost].filter((id) => !selected.has(id)).sort(compareIds),
    wrong: [...selected].filter((id) => !lost.has(id)).sort(compareIds),
  }
}
