import type { CriticalMember, FailureScenario, Network } from '@/types'
import { EMPTY_FAILURES, isPersonAvailable } from './failures'
import { multiSourceBFS } from './reachability'

/**
 * Ranks every available person (coordinator or member) by the damage caused
 * when that single person fails. Pure: does not mutate its arguments.
 */
export function rankCriticalMembers(
  network: Network,
  failures: FailureScenario = EMPTY_FAILURES,
): CriticalMember[] {
  const baseline = multiSourceBFS(network, failures)
  const baselineReached = new Set(baseline.reached)
  const candidates = network.people.filter((p) => isPersonAvailable(p, failures))

  const ranked: CriticalMember[] = candidates.map((p) => {
    const failuresWithout: FailureScenario = {
      ...failures,
      unavailablePersonIds: [...failures.unavailablePersonIds, p.id],
    }
    const result = multiSourceBFS(network, failuresWithout)
    const reachedAfter = new Set(result.reached)

    let newlyIsolated = 0
    for (const id of baselineReached) {
      if (id !== p.id && !reachedAfter.has(id)) newlyIsolated++
    }

    const pWasEligible = p.role !== 'coordinator'
    const denominator = baseline.eligibleCount - (pWasEligible ? 1 : 0)
    const drop = denominator > 0 ? newlyIsolated / denominator : 0

    return {
      personId: p.id,
      name: p.name,
      reachabilityWithout: result.reachability,
      drop,
      newlyIsolated,
    }
  })

  return ranked.sort(
    (a, b) =>
      b.newlyIsolated - a.newlyIsolated ||
      b.drop - a.drop ||
      (a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0),
  )
}
