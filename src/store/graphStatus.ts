import type {
  FailureScenario,
  GraphStatus,
  GraphStatusResult,
  Network,
} from '@/types'
import { isConnectionActive, isPersonAvailable } from '@/engine/failures'
import { multiSourceBFS } from '@/engine/reachability'

/** Pure mapping from engine results to per-node status. Never mutates its inputs. */
export function computeGraphStatus(
  network: Network,
  failures: FailureScenario,
  activeBackupIds: readonly string[] = [],
): GraphStatusResult {
  const result = multiSourceBFS(network, failures, new Set(activeBackupIds))
  const sources = new Set(result.sources)
  const reached = new Set(result.reached)
  const statusById: Record<string, GraphStatus> = {}
  for (const p of network.people) {
    if (!isPersonAvailable(p, failures)) statusById[p.id] = 'unavailable'
    else if (sources.has(p.id)) statusById[p.id] = 'coordinator'
    else if (reached.has(p.id)) statusById[p.id] = 'reached'
    else statusById[p.id] = 'isolated'
  }
  return {
    statusById,
    failedConnectionIds: network.connections
      .filter((c) => !isConnectionActive(c, network, failures))
      .map((c) => c.id),
    activeBackupIds: [...activeBackupIds],
  }
}

export interface StatusCounts {
  reached: number
  eligible: number
  isolated: number
  unavailable: number
}

export function countStatuses(statusById: Readonly<Record<string, GraphStatus>>): StatusCounts {
  let reached = 0
  let isolated = 0
  let unavailable = 0
  for (const s of Object.values(statusById)) {
    if (s === 'reached') reached++
    else if (s === 'isolated') isolated++
    else if (s === 'unavailable') unavailable++
  }
  return { reached, eligible: reached + isolated, isolated, unavailable }
}

export function summaryText(counts: StatusCounts): string {
  return `${counts.reached} of ${counts.eligible} members reached, ${counts.isolated} isolated, ${counts.unavailable} unavailable`
}

/** Returns a new network with one person's position replaced. Other objects are shared, not mutated. */
export function withPersonMoved(
  network: Network,
  id: string,
  position: { x: number; y: number },
): Network {
  if (!network.people.some((p) => p.id === id)) return network
  return {
    ...network,
    people: network.people.map((p) => (p.id === id ? { ...p, position: { ...position } } : p)),
  }
}
