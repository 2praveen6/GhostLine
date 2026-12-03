import type {
  Connection,
  LabeledScenario,
  Network,
  ReachabilityResult,
  RecoveryPlan,
  RecoveryStep,
  RejectedCandidate,
  ResilienceSummary,
  ScenarioOutcome,
} from '@/types'
import { isPersonAvailable } from './failures'
import { multiSourceBFS } from './reachability'

const MAX_BUDGET = 500

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

function normalizeBudget(budget: number): number {
  if (!Number.isFinite(budget)) return 0
  return Math.min(MAX_BUDGET, Math.max(0, Math.floor(budget)))
}

/**
 * Splits candidate connection ids into feasible and rejected. Candidates are
 * processed in ascending id order. Pure: inputs are not mutated.
 */
export function evaluateCandidates(
  network: Network,
  candidateIds: readonly string[],
  scenarios: readonly LabeledScenario[],
): { feasible: string[]; rejected: RejectedCandidate[] } {
  const ordered = [...candidateIds].sort(compareIds)
  const byId = new Map<string, Connection>()
  for (const c of network.connections) if (!byId.has(c.id)) byId.set(c.id, c)
  const peopleById = new Map(network.people.map((p) => [p.id, p]))
  const primaryEdges = new Set<string>()
  for (const c of network.connections) {
    if (!c.isBackup) primaryEdges.add(`${c.from}\u0000${c.to}`)
  }

  const feasible: string[] = []
  const feasibleEdges = new Set<string>()
  const rejected: RejectedCandidate[] = []
  const seen = new Set<string>()
  const reject = (connectionId: string, reason: RejectedCandidate['reason'], message: string): void => {
    rejected.push({ connectionId, reason, message })
  }

  for (const id of ordered) {
    if (seen.has(id)) {
      reject(id, 'DUPLICATE_CANDIDATE', `Candidate ${id} was listed more than once.`)
      continue
    }
    seen.add(id)

    const c = byId.get(id)
    if (!c) {
      reject(id, 'UNKNOWN_CONNECTION', `Connection ${id} does not exist.`)
      continue
    }
    if (!c.isBackup) {
      reject(id, 'NOT_BACKUP', `Connection ${id} is not marked as a permitted backup.`)
      continue
    }
    if (c.from === c.to) {
      reject(id, 'SELF_LOOP', `Connection ${id} connects a person to themselves.`)
      continue
    }
    const from = peopleById.get(c.from)
    const to = peopleById.get(c.to)
    if (!from || !to) {
      reject(id, 'MISSING_ENDPOINT', `Connection ${id} references a person that does not exist.`)
      continue
    }
    const edgeKey = `${c.from}\u0000${c.to}`
    if (primaryEdges.has(edgeKey)) {
      reject(id, 'DUPLICATE_OF_PRIMARY', `Connection ${id} duplicates an existing primary link.`)
      continue
    }
    if (feasibleEdges.has(edgeKey)) {
      reject(id, 'DUPLICATE_OF_PRIMARY', `Connection ${id} duplicates an earlier candidate link.`)
      continue
    }
    const neverUsable =
      scenarios.length > 0 &&
      scenarios.every(
        (s) =>
          s.failures.failedConnectionIds.includes(c.id) ||
          s.failures.failedChannels.includes(c.channel) ||
          !isPersonAvailable(from, s.failures) ||
          !isPersonAvailable(to, s.failures),
      )
    if (neverUsable) {
      reject(id, 'NEVER_USABLE', `Connection ${id} cannot be used in any selected scenario.`)
      continue
    }
    feasible.push(id)
    feasibleEdges.add(edgeKey)
  }

  return { feasible, rejected }
}

/** Average and worst-case reachability over non-null values. */
export function summarizeResilience(
  values: Array<number | null>,
  scenarioIds: string[],
): ResilienceSummary {
  let sum = 0
  let count = 0
  let worst: number | null = null
  let worstId: string | null = null
  values.forEach((v, i) => {
    if (v === null) return
    sum += v
    count++
    if (worst === null || v < worst) {
      worst = v
      worstId = scenarioIds[i] ?? null
    }
  })
  if (count === 0) return { average: null, worst: null, worstScenarioId: null }
  return { average: sum / count, worst, worstScenarioId: worstId }
}

/**
 * Greedy backup-link selection.
 * Complexity: O(budget × candidates × scenarios × (V+E)).
 */
export function computeRecoveryPlan(
  network: Network,
  scenarios: readonly LabeledScenario[],
  budget: number,
  candidateIds?: readonly string[],
): RecoveryPlan {
  const b = normalizeBudget(budget)
  const ids = candidateIds ?? network.connections.filter((c) => c.isBackup).map((c) => c.id)
  const { feasible, rejected } = evaluateCandidates(network, ids, scenarios)
  const connById = new Map(network.connections.map((c) => [c.id, c]))

  const run = (active: ReadonlySet<string>): ReachabilityResult[] =>
    scenarios.map((s) => multiSourceBFS(network, s.failures, active))
  const total = (rs: ReachabilityResult[]): number => rs.reduce((acc, r) => acc + r.reachedCount, 0)

  const baselineResults = run(new Set<string>())
  const steps: RecoveryStep[] = []
  const chosen = new Set<string>()
  let current = baselineResults
  let currentTotal = total(current)
  let stopReason: RecoveryPlan['stopReason']

  if (scenarios.length === 0) stopReason = 'NO_SCENARIOS'
  else if (b === 0) stopReason = 'ZERO_BUDGET'
  else if (feasible.length === 0) stopReason = 'NO_CANDIDATES'
  else {
    stopReason = 'NO_IMPROVEMENT'
    while (steps.length < b) {
      let bestId: string | null = null
      let bestGain = 0
      let bestResults: ReachabilityResult[] = current
      for (const id of feasible) {
        if (chosen.has(id)) continue
        const trial = run(new Set([...chosen, id]))
        const gain = total(trial) - currentTotal
        if (gain > bestGain) {
          bestGain = gain
          bestId = id
          bestResults = trial
        }
      }
      if (bestId === null) break
      const conn = connById.get(bestId)
      if (!conn) break
      const newlyReachedByScenario: Record<string, string[]> = {}
      const scenariosHelped: string[] = []
      scenarios.forEach((s, i) => {
        const before = new Set(current[i].reached)
        const added = bestResults[i].reached.filter((id) => !before.has(id)).sort(compareIds)
        if (added.length > 0) {
          newlyReachedByScenario[s.id] = added
          scenariosHelped.push(s.id)
        }
      })
      steps.push({
        connectionId: bestId,
        from: conn.from,
        to: conn.to,
        channel: conn.channel,
        gain: bestGain,
        scenariosHelped,
        newlyReachedByScenario,
      })
      chosen.add(bestId)
      current = bestResults
      currentTotal += bestGain
      if (steps.length >= b) stopReason = 'BUDGET_EXHAUSTED'
    }
  }

  const upperBound = run(new Set(feasible))
  const outcomes: ScenarioOutcome[] = scenarios.map((s, i) => ({
    scenarioId: s.id,
    label: s.label,
    eligibleCount: baselineResults[i].eligibleCount,
    baselineReached: baselineResults[i].reachedCount,
    recoveredReached: current[i].reachedCount,
    baselineReachability: baselineResults[i].reachability,
    recoveredReachability: current[i].reachability,
    stillIsolated: [...current[i].isolated],
    unrecoverable: [...upperBound[i].isolated],
  }))
  const scenarioIds = scenarios.map((s) => s.id)

  return {
    budget: b,
    steps,
    rejected,
    feasibleCandidateIds: feasible,
    outcomes,
    baseline: summarizeResilience(outcomes.map((o) => o.baselineReachability), scenarioIds),
    recovered: summarizeResilience(outcomes.map((o) => o.recoveredReachability), scenarioIds),
    stopReason,
  }
}

/** Returns a NEW network where the given backup connections become primary. */
export function applyRecoveryPlan(network: Network, connectionIds: readonly string[]): Network {
  const promote = new Set(connectionIds)
  return {
    id: network.id,
    name: network.name,
    people: network.people.map((p) => ({ ...p, position: { ...p.position } })),
    connections: network.connections.map((c) =>
      promote.has(c.id) && c.isBackup ? { ...c, isBackup: false } : { ...c },
    ),
  }
}
