import { describe, it, expect } from 'vitest'
import { buildAdjacency } from '@/engine/graph'
import type { ChannelType, Connection, Network, Person } from '@/types'

const person = (id: string, role: Person['role'] = 'member', available = true): Person => ({
  id,
  name: id,
  role,
  available,
  position: { x: 0, y: 0 },
})
const conn = (id: string, from: string, to: string, channel: ChannelType = 'Phone'): Connection => ({
  id,
  from,
  to,
  channel,
  isBackup: false,
})
const net = (people: Person[], connections: Connection[]): Network => ({
  id: 'n',
  name: 'n',
  people,
  connections,
})
const failures = (f: Partial<{ p: string[]; ch: ChannelType[]; c: string[] }>) => ({
  unavailablePersonIds: f.p ?? [],
  failedChannels: f.ch ?? [],
  failedConnectionIds: f.c ?? [],
})

describe('buildAdjacency', () => {
  it('returns empty map for empty network', () => {
    expect(buildAdjacency(net([], [])).size).toBe(0)
  })

  it('keys every person, with directed edges only', () => {
    const adj = buildAdjacency(net([person('a'), person('b')], [conn('1', 'a', 'b')]))
    expect(adj.get('a')).toEqual(['b'])
    expect(adj.get('b')).toEqual([])
  })

  it('sorts and deduplicates neighbours', () => {
    const adj = buildAdjacency(
      net(
        [person('a'), person('b'), person('c')],
        [conn('1', 'a', 'c'), conn('2', 'a', 'b'), conn('3', 'a', 'b', 'SMS')],
      ),
    )
    expect(adj.get('a')).toEqual(['b', 'c'])
  })

  it('excludes self loops and missing endpoints', () => {
    const adj = buildAdjacency(net([person('a')], [conn('1', 'a', 'a'), conn('2', 'a', 'zz')]))
    expect(adj.get('a')).toEqual([])
  })

  it('excludes failed connections and channels', () => {
    const n = net(
      [person('a'), person('b'), person('c')],
      [conn('1', 'a', 'b'), conn('2', 'a', 'c', 'SMS')],
    )
    expect(buildAdjacency(n, failures({ c: ['1'] })).get('a')).toEqual(['c'])
    expect(buildAdjacency(n, failures({ ch: ['SMS'] })).get('a')).toEqual(['b'])
  })

  it('unavailable people neither forward nor receive', () => {
    const n = net(
      [person('a'), person('b'), person('c')],
      [conn('1', 'a', 'b'), conn('2', 'b', 'c')],
    )
    const adj = buildAdjacency(n, failures({ p: ['b'] }))
    expect(adj.get('a')).toEqual([])
    expect(adj.get('b')).toEqual([])
    const adj2 = buildAdjacency(net([person('a'), person('b', 'member', false)], [conn('1', 'a', 'b')]))
    expect(adj2.get('a')).toEqual([])
  })

  it('ignores backup edges by default and uses them when explicitly activated', () => {
    const n = net(
      [person('a'), person('b')],
      [{ ...conn('bk', 'a', 'b'), isBackup: true }],
    )
    expect(buildAdjacency(n).get('a')).toEqual([])
    expect(buildAdjacency(n, undefined, new Set(['bk'])).get('a')).toEqual(['b'])
  })

  it('does not mutate input', () => {
    const n = net([person('a'), person('b')], [conn('1', 'a', 'b')])
    const before = JSON.stringify(n)
    buildAdjacency(n, failures({ p: ['b'] }))
    expect(JSON.stringify(n)).toBe(before)
  })
})
