import type { FailureScenario, Network, ReachabilityResult } from '@/types'
import { EMPTY_FAILURES, isPersonAvailable } from './failures'
import { buildAdjacency } from './graph'

export function multiSourceBFS(
  network: Network,
  failures: FailureScenario = EMPTY_FAILURES,
  activeBackupIds: ReadonlySet<string> = new Set<string>(),
): ReachabilityResult {
  const adj = buildAdjacency(network, failures, activeBackupIds)
  const available = network.people.filter((p) => isPersonAvailable(p, failures))

  const sources = available
    .filter((p) => p.role === 'coordinator')
    .map((p) => p.id)
    .sort()
  const sourceSet = new Set(sources)

  const depth: Record<string, number> = {}
  const queue: string[] = []
  for (const s of sources) {
    depth[s] = 0
    queue.push(s)
  }

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    const d = depth[current]
    for (const next of adj.get(current) ?? []) {
      if (depth[next] === undefined) {
        depth[next] = d + 1
        queue.push(next)
      }
    }
  }

  const eligible = available.filter((p) => !sourceSet.has(p.id)).map((p) => p.id).sort()
  const reached = eligible.filter((id) => depth[id] !== undefined)
  const isolated = eligible.filter((id) => depth[id] === undefined)

  return {
    sources,
    reached,
    isolated,
    depth,
    eligibleCount: eligible.length,
    reachedCount: reached.length,
    reachability: eligible.length === 0 ? null : reached.length / eligible.length,
  }
}

/** Max hop depth among reached members; null if none reached. */
export function communicationDepth(result: ReachabilityResult): number | null {
  if (result.reached.length === 0) return null
  return Math.max(...result.reached.map((id) => result.depth[id]))
}
