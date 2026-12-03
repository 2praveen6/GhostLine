import { describe, expect, it } from 'vitest'
import { buildScenarioOptions, pickScenarios } from '../../src/store/revivalScenarios'
import type { FailureScenario, Network } from '../../src/types'

const failures: FailureScenario = {
  unavailablePersonIds: ['a'],
  failedChannels: [],
  failedConnectionIds: [],
}

const network: Network = {
  id: 'n',
  name: 'n',
  people: [
    { id: 'a', name: 'Ann', role: 'coordinator', available: true, position: { x: 0, y: 0 } },
    { id: 'b', name: 'Bob', role: 'member', available: false, position: { x: 1, y: 0 } },
    { id: 'c', name: 'Cy', role: 'member', available: true, position: { x: 2, y: 0 } },
  ],
  connections: [],
}

describe('buildScenarioOptions', () => {
  it('lists current, channel outages, then available people', () => {
    const opts = buildScenarioOptions(network, failures)
    expect(opts.map((o) => o.id)).toEqual([
      'current',
      'channel:Phone',
      'channel:SMS',
      'channel:Email',
      'channel:Radio',
      'person:a',
      'person:c',
    ])
    expect(opts[0].failures).toBe(failures)
    expect(opts[0].label).toBe('Current Ghost Scan failures')
    expect(opts[1].label).toBe('Phone outage')
    expect(opts[6].label).toBe('Cy unavailable')
  })

  it('pickScenarios ignores unknown keys', () => {
    const opts = buildScenarioOptions(network, failures)
    expect(pickScenarios(opts, ['person:c', 'nope']).map((o) => o.id)).toEqual(['person:c'])
  })
})
