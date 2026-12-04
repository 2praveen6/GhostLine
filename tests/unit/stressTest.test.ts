import { describe, expect, it } from 'vitest'
import { rankCriticalMembers } from '@/engine/stressTest'
import type { Connection, FailureScenario, Network, Person } from '@/types'

const person = (id: string, role: Person['role'] = 'member'): Person => ({
  id,
  name: id,
  role,
  available: true,
  position: { x: 0, y: 0 },
})
const edge = (from: string, to: string): Connection => ({
  id: `${from}-${to}`,
  from,
  to,
  channel: 'Phone',
  isBackup: false,
})
const net = (people: Person[], connections: Connection[]): Network => ({
  id: 'n',
  name: 'n',
  people,
  connections,
})
const noFailures: FailureScenario = {
  unavailablePersonIds: [],
  failedChannels: [],
  failedConnectionIds: [],
}

describe('rankCriticalMembers', () => {
  it('returns [] for an empty network', () => {
    expect(rankCriticalMembers(net([], []))).toEqual([])
  })

  it('ranks A highest among members on line C->A->B->D', () => {
    const n = net(
      [person('C', 'coordinator'), person('A'), person('B'), person('D')],
      [edge('C', 'A'), edge('A', 'B'), edge('B', 'D')],
    )
    const r = rankCriticalMembers(n)
    const byId = Object.fromEntries(r.map((m) => [m.personId, m]))
    expect(byId.A.newlyIsolated).toBe(2)
    expect(byId.A.drop).toBe(1)
    expect(byId.A.reachabilityWithout).toBe(0)
    expect(byId.B.newlyIsolated).toBe(1)
    expect(byId.D.newlyIsolated).toBe(0)
    // the coordinator is also a candidate and isolates all three members
    expect(r[0].personId).toBe('C')
    expect(r[0].newlyIsolated).toBe(3)
    expect(r[1].personId).toBe('A')
  })

  it('coordinator removal isolates everyone in a star', () => {
    const n = net(
      [person('C', 'coordinator'), person('A'), person('B'), person('D')],
      [edge('C', 'A'), edge('C', 'B'), edge('C', 'D')],
    )
    const r = rankCriticalMembers(n)
    expect(r[0].personId).toBe('C')
    expect(r[0].newlyIsolated).toBe(3)
    expect(r[0].drop).toBe(1)
    expect(r[0].reachabilityWithout).toBe(0)
    expect(r.slice(1).every((m) => m.newlyIsolated === 0)).toBe(true)
  })

  it('redundant cycle has no single point of failure', () => {
    const n = net(
      [person('C1', 'coordinator'), person('C2', 'coordinator'), person('A'), person('B')],
      [edge('C1', 'A'), edge('C1', 'B'), edge('C2', 'A'), edge('C2', 'B')],
    )
    const r = rankCriticalMembers(n)
    expect(r).toHaveLength(4)
    expect(r.every((m) => m.newlyIsolated === 0 && m.drop === 0)).toBe(true)
  })

  it('excludes people already unavailable', () => {
    const n = net(
      [person('C', 'coordinator'), person('A'), person('B')],
      [edge('C', 'A'), edge('C', 'B')],
    )
    const r = rankCriticalMembers(n, { ...noFailures, unavailablePersonIds: ['A'] })
    expect(r.map((m) => m.personId)).not.toContain('A')
    expect(r).toHaveLength(2)
  })

  it('breaks ties by personId ascending', () => {
    const n = net(
      [person('C', 'coordinator'), person('Z'), person('B'), person('M')],
      [edge('C', 'Z'), edge('C', 'B'), edge('C', 'M')],
    )
    const r = rankCriticalMembers(n)
    expect(r.map((m) => m.personId)).toEqual(['C', 'B', 'M', 'Z'])
  })

  it('hand-computed partial drop on a tree with a leaf branch', () => {
    // C->A, A->B, A->D, C->E. Eligible = 4.
    const n = net(
      [person('C', 'coordinator'), person('A'), person('B'), person('D'), person('E')],
      [edge('C', 'A'), edge('A', 'B'), edge('A', 'D'), edge('C', 'E')],
    )
    const byId = Object.fromEntries(rankCriticalMembers(n).map((m) => [m.personId, m]))
    expect(byId.A.newlyIsolated).toBe(2)
    expect(byId.A.drop).toBeCloseTo(2 / 3) // denominator = 4 eligible - A itself
    expect(byId.A.reachabilityWithout).toBeCloseTo(1 / 3)
    expect(byId.E.newlyIsolated).toBe(0)
    expect(byId.E.reachabilityWithout).toBe(1)
  })

  it('does not mutate inputs', () => {
    const n = net(
      [person('C', 'coordinator'), person('A'), person('B')],
      [edge('C', 'A'), edge('A', 'B')],
    )
    const f: FailureScenario = { ...noFailures, unavailablePersonIds: ['B'] }
    const nBefore = JSON.stringify(n)
    const fBefore = JSON.stringify(f)
    rankCriticalMembers(n, f)
    expect(JSON.stringify(n)).toBe(nBefore)
    expect(JSON.stringify(f)).toBe(fBefore)
  })
})
