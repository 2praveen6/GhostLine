import { describe, it, expect } from 'vitest'
import { multiSourceBFS, communicationDepth } from '@/engine/reachability'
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

const line = () =>
  net(
    [person('c', 'coordinator'), person('a'), person('b'), person('d')],
    [conn('1', 'c', 'a'), conn('2', 'a', 'b'), conn('3', 'b', 'd')],
  )

describe('multiSourceBFS', () => {
  it('empty network yields N/A', () => {
    const r = multiSourceBFS(net([], []))
    expect(r.reachability).toBeNull()
    expect(r.reached).toEqual([])
    expect(communicationDepth(r)).toBeNull()
  })

  it('single coordinator with zero eligible is N/A, not 100%', () => {
    const r = multiSourceBFS(net([person('c', 'coordinator')], []))
    expect(r.sources).toEqual(['c'])
    expect(r.eligibleCount).toBe(0)
    expect(r.reachability).toBeNull()
  })

  it('line: reaches all with correct depths', () => {
    const r = multiSourceBFS(line())
    expect(r.reachability).toBe(1)
    expect(r.depth).toEqual({ c: 0, a: 1, b: 2, d: 3 })
    expect(communicationDepth(r)).toBe(3)
  })

  it('diamond: depth is shortest hop count', () => {
    const n = net(
      [person('s', 'coordinator'), person('a'), person('b'), person('t')],
      [conn('1', 's', 'a'), conn('2', 's', 'b'), conn('3', 'a', 't'), conn('4', 'b', 't')],
    )
    const r = multiSourceBFS(n)
    expect(r.depth).toEqual({ s: 0, a: 1, b: 1, t: 2 })
    expect(r.reached).toEqual(['a', 'b', 't'])
  })

  it('handles cycles', () => {
    const n = net(
      [person('s', 'coordinator'), person('a'), person('b')],
      [conn('1', 's', 'a'), conn('2', 'a', 'b'), conn('3', 'b', 'a')],
    )
    const r = multiSourceBFS(n)
    expect(r.reachability).toBe(1)
    expect(r.depth.b).toBe(2)
  })

  it('disconnected graph reports isolated members', () => {
    const n = net(
      [person('s', 'coordinator'), person('a'), person('x'), person('y')],
      [conn('1', 's', 'a'), conn('2', 'x', 'y')],
    )
    const r = multiSourceBFS(n)
    expect(r.reached).toEqual(['a'])
    expect(r.isolated).toEqual(['x', 'y'])
    expect(r.reachability).toBeCloseTo(1 / 3)
  })

  it('no coordinators: nothing reached', () => {
    const r = multiSourceBFS(net([person('a'), person('b')], [conn('1', 'a', 'b')]))
    expect(r.sources).toEqual([])
    expect(r.reached).toEqual([])
    expect(r.isolated).toEqual(['a', 'b'])
    expect(r.reachability).toBe(0)
  })

  it('unavailable coordinator is excluded as a source', () => {
    const r = multiSourceBFS(line(), failures({ p: ['c'] }))
    expect(r.sources).toEqual([])
    expect(r.reached).toEqual([])
    expect(r.isolated).toEqual(['a', 'b', 'd'])
  })

  it('second coordinator still serves when the first is unavailable', () => {
    const n = net(
      [person('c1', 'coordinator'), person('c2', 'coordinator'), person('a')],
      [conn('1', 'c1', 'a'), conn('2', 'c2', 'a')],
    )
    const r = multiSourceBFS(n, failures({ p: ['c1'] }))
    expect(r.sources).toEqual(['c2'])
    expect(r.reached).toEqual(['a'])
  })

  it('unavailable relay blocks forwarding and is not eligible', () => {
    const r = multiSourceBFS(line(), failures({ p: ['a'] }))
    expect(r.reached).toEqual([])
    expect(r.isolated).toEqual(['b', 'd'])
    expect(r.eligibleCount).toBe(2)
  })

  it('person with available=false behaves as unavailable', () => {
    const n = net(
      [person('c', 'coordinator'), person('a', 'member', false), person('b')],
      [conn('1', 'c', 'a'), conn('2', 'a', 'b')],
    )
    const r = multiSourceBFS(n)
    expect(r.reached).toEqual([])
    expect(r.isolated).toEqual(['b'])
  })

  it('channel failure blocks that channel only', () => {
    const n = net(
      [person('c', 'coordinator'), person('a'), person('b')],
      [conn('1', 'c', 'a', 'Phone'), conn('2', 'c', 'b', 'SMS')],
    )
    const r = multiSourceBFS(n, failures({ ch: ['Phone'] }))
    expect(r.reached).toEqual(['b'])
    expect(r.isolated).toEqual(['a'])
  })

  it('connection failure blocks downstream members', () => {
    const r = multiSourceBFS(line(), failures({ c: ['2'] }))
    expect(r.reached).toEqual(['a'])
    expect(r.isolated).toEqual(['b', 'd'])
  })

  it('does not follow edges backwards', () => {
    const n = net([person('c', 'coordinator'), person('a')], [conn('1', 'a', 'c')])
    expect(multiSourceBFS(n).reached).toEqual([])
  })

  it('all eligible people unavailable → N/A', () => {
    const r = multiSourceBFS(line(), failures({ p: ['a', 'b', 'd'] }))
    expect(r.eligibleCount).toBe(0)
    expect(r.reachability).toBeNull()
  })
})
