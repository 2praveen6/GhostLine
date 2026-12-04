import { describe, expect, it } from 'vitest'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { EMPTY_FAILURES, isConnectionActive } from '@/engine/failures'
import { multiSourceBFS } from '@/engine/reachability'
import {
  computeGraphStatus,
  countStatuses,
  summaryText,
  withPersonMoved,
} from '@/store/graphStatus'
import type { FailureScenario } from '@/types'

describe('computeGraphStatus', () => {
  for (const sc of SAMPLE_SCENARIOS) {
    it(`matches multiSourceBFS for ${sc.id}, with and without failures`, () => {
      const net = sc.build()
      const snapshot = JSON.stringify(net)
      const failures: FailureScenario[] = [
        EMPTY_FAILURES,
        {
          unavailablePersonIds: net.people.slice(1, 3).map((p) => p.id),
          failedChannels: ['SMS'],
          failedConnectionIds: net.connections.slice(0, 2).map((c) => c.id),
        },
      ]
      for (const f of failures) {
        const bfs = multiSourceBFS(net, f)
        const g = computeGraphStatus(net, f)
        const by = (s: string) =>
          Object.keys(g.statusById).filter((id) => g.statusById[id] === s).sort()
        expect(by('reached')).toEqual(bfs.reached)
        expect(by('isolated')).toEqual(bfs.isolated)
        expect(by('coordinator')).toEqual(bfs.sources)
        const unavailable = net.people
          .filter((p) => !p.available || f.unavailablePersonIds.includes(p.id))
          .map((p) => p.id)
          .sort()
        expect(by('unavailable')).toEqual(unavailable)
        expect(g.failedConnectionIds).toEqual(
          net.connections.filter((c) => !isConnectionActive(c, net, f)).map((c) => c.id),
        )
        expect(Object.keys(g.statusById)).toHaveLength(net.people.length)
      }
      expect(JSON.stringify(net)).toBe(snapshot)
    })
  }

  it('handles an empty network', () => {
    const g = computeGraphStatus({ id: 'e', name: 'e', people: [], connections: [] }, EMPTY_FAILURES)
    expect(g.statusById).toEqual({})
    expect(summaryText(countStatuses(g.statusById))).toBe(
      '0 of 0 members reached, 0 isolated, 0 unavailable',
    )
  })
})

describe('withPersonMoved', () => {
  it('returns a new network with only the target position changed', () => {
    const net = SAMPLE_SCENARIOS[0].build()
    const snapshot = JSON.stringify(net)
    const target = net.people[0]
    const moved = withPersonMoved(net, target.id, { x: 5, y: 7 })
    expect(JSON.stringify(net)).toBe(snapshot)
    expect(moved).not.toBe(net)
    expect(moved.people[0].position).toEqual({ x: 5, y: 7 })
    expect(moved.people.slice(1)).toEqual(net.people.slice(1))
    expect(withPersonMoved(net, 'nope', { x: 1, y: 1 })).toBe(net)
  })
})
