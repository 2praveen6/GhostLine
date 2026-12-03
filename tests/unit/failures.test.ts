import { describe, it, expect } from 'vitest'
import {
  EMPTY_FAILURES,
  applyFailures,
  isConnectionActive,
  isPersonAvailable,
} from '@/engine/failures'
import type { Connection, FailureScenario, Network, Person } from '@/types'

const person = (id: string, available = true): Person => ({
  id,
  name: id,
  role: 'member',
  available,
  position: { x: 1, y: 2 },
})
const conn = (id: string, from: string, to: string, channel: Connection['channel'] = 'Phone'): Connection => ({
  id,
  from,
  to,
  channel,
  isBackup: false,
})
const network: Network = {
  id: 'n',
  name: 'n',
  people: [person('a'), person('b'), person('c', false)],
  connections: [conn('1', 'a', 'b'), conn('2', 'b', 'c'), conn('3', 'a', 'b', 'SMS')],
}
const f = (p: Partial<FailureScenario>): FailureScenario => ({ ...EMPTY_FAILURES, ...p })

describe('failures', () => {
  it('isPersonAvailable honours flag and failure list', () => {
    expect(isPersonAvailable(person('a'), EMPTY_FAILURES)).toBe(true)
    expect(isPersonAvailable(person('a', false), EMPTY_FAILURES)).toBe(false)
    expect(isPersonAvailable(person('a'), f({ unavailablePersonIds: ['a'] }))).toBe(false)
  })

  it('isConnectionActive checks id, channel, endpoints and availability', () => {
    const c1 = network.connections[0]
    expect(isConnectionActive(c1, network, EMPTY_FAILURES)).toBe(true)
    expect(isConnectionActive(c1, network, f({ failedConnectionIds: ['1'] }))).toBe(false)
    expect(isConnectionActive(c1, network, f({ failedChannels: ['Phone'] }))).toBe(false)
    expect(isConnectionActive(c1, network, f({ unavailablePersonIds: ['b'] }))).toBe(false)
    expect(isConnectionActive(network.connections[1], network, EMPTY_FAILURES)).toBe(false)
    expect(isConnectionActive(conn('x', 'a', 'zz'), network, EMPTY_FAILURES)).toBe(false)
    expect(isConnectionActive(conn('y', 'a', 'a'), network, EMPTY_FAILURES)).toBe(false)
  })

  it('applyFailures marks people unavailable and removes failed connections', () => {
    const out = applyFailures(
      network,
      f({ unavailablePersonIds: ['a'], failedChannels: ['SMS'], failedConnectionIds: ['2'] }),
    )
    expect(out.people.map((p) => p.available)).toEqual([false, true, false])
    expect(out.connections.map((c) => c.id)).toEqual(['1'])
  })

  it('applyFailures with no failures keeps content but returns copies', () => {
    const out = applyFailures(network, EMPTY_FAILURES)
    expect(out).toEqual(network)
    expect(out).not.toBe(network)
    expect(out.people[0]).not.toBe(network.people[0])
    expect(out.people[0].position).not.toBe(network.people[0].position)
    expect(out.connections[0]).not.toBe(network.connections[0])
  })

  it('applyFailures does not mutate input', () => {
    const nBefore = JSON.stringify(network)
    const fail = f({ unavailablePersonIds: ['a'], failedConnectionIds: ['1'] })
    const fBefore = JSON.stringify(fail)
    const out = applyFailures(network, fail)
    out.people[0].position.x = 99
    out.connections[0].isBackup = true
    expect(JSON.stringify(network)).toBe(nBefore)
    expect(JSON.stringify(fail)).toBe(fBefore)
  })
})
