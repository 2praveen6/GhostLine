import type { FailureScenario, Network } from '@/types'
import { EMPTY_FAILURES, isPersonAvailable } from './failures'

/**
 * Directed adjacency list keyed by every person id. Failed connections,
 * self loops, dangling endpoints, and edges touching unavailable people are
 * excluded. Neighbour lists are deduplicated and sorted by id.
 */
export function buildAdjacency(
  network: Network,
  failures: FailureScenario = EMPTY_FAILURES,
  activeBackupIds: ReadonlySet<string> = new Set<string>(),
): Map<string, string[]> {
  const availability = new Map<string, boolean>()
  for (const p of network.people) {
    availability.set(p.id, isPersonAvailable(p, failures))
  }

  const sets = new Map<string, Set<string>>()
  for (const p of network.people) sets.set(p.id, new Set())

  for (const c of network.connections) {
    if (failures.failedConnectionIds.includes(c.id)) continue
    if (failures.failedChannels.includes(c.channel)) continue
    if (c.from === c.to) continue
    if (c.isBackup && !activeBackupIds.has(c.id)) continue
    if (!availability.get(c.from) || !availability.get(c.to)) continue
    sets.get(c.from)?.add(c.to)
  }

  const adj = new Map<string, string[]>()
  for (const [id, set] of sets) {
    adj.set(id, [...set].sort())
  }
  return adj
}
