import type { CriticalMember, CriticalitySplit, FailureScenario, Network } from '@/types'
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

/**
 * Splits the critical ranking by role (order preserved) and computes the
 * impact of every currently available coordinator being unavailable at once.
 * Pure: does not mutate its arguments.
 */
export function splitCriticality(
  network: Network,
  failures: FailureScenario = EMPTY_FAILURES,
): CriticalitySplit {
  const roleById = new Map(network.people.map((p) => [p.id, p.role]))
  const ranked = rankCriticalMembers(network, failures)
  const coordinators = ranked.filter((m) => roleById.get(m.personId) === 'coordinator')
  const members = ranked.filter((m) => roleById.get(m.personId) !== 'coordinator')

  const activeCoordinatorIds = network.people
    .filter((p) => p.role === 'coordinator' && isPersonAvailable(p, failures))
    .map((p) => p.id)
    .sort()
  const without = multiSourceBFS(network, {
    ...failures,
    unavailablePersonIds: [...failures.unavailablePersonIds, ...activeCoordinatorIds],
  })

  return {
    coordinators,
    members,
    allCoordinatorsLost: {
      activeCoordinatorIds,
      reachabilityWithout: without.reachability,
      membersLost: without.eligibleCount - without.reachedCount,
      eligibleCount: without.eligibleCount,
    },
  }
}
