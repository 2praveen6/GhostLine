import type { Connection, FailureScenario, Network, Person } from '@/types'

export const EMPTY_FAILURES: FailureScenario = {
  unavailablePersonIds: [],
  failedChannels: [],
  failedConnectionIds: [],
}

export function isPersonAvailable(person: Person, failures: FailureScenario): boolean {
  return person.available && !failures.unavailablePersonIds.includes(person.id)
}

/** A connection is active if not failed by id/channel and both endpoints exist and are available. */
export function isConnectionActive(
  conn: Connection,
  network: Network,
  failures: FailureScenario,
): boolean {
  if (failures.failedConnectionIds.includes(conn.id)) return false
  if (failures.failedChannels.includes(conn.channel)) return false
  if (conn.from === conn.to) return false
  const from = network.people.find((p) => p.id === conn.from)
  const to = network.people.find((p) => p.id === conn.to)
  if (!from || !to) return false
  return isPersonAvailable(from, failures) && isPersonAvailable(to, failures)
}

/** Returns a new network with failures applied. Never mutates the input. */
export function applyFailures(network: Network, failures: FailureScenario): Network {
  const people: Person[] = network.people.map((p) => ({
    ...p,
    position: { ...p.position },
    available: isPersonAvailable(p, failures),
  }))
  const connections: Connection[] = network.connections
    .filter(
      (c) =>
        !failures.failedConnectionIds.includes(c.id) &&
        !failures.failedChannels.includes(c.channel),
    )
    .map((c) => ({ ...c }))
  return { id: network.id, name: network.name, people, connections }
}
