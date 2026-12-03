import { describe, it, expect } from 'vitest'
import { validateNetwork } from '@/engine/validation'
import type { Connection, Network, Person } from '@/types'

const person = (id: string): Person => ({
  id,
  name: id,
  role: 'member',
  available: true,
  position: { x: 0, y: 0 },
})
const conn = (id: string, from: string, to: string): Connection => ({
  id,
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

describe('validateNetwork', () => {
  it('accepts empty and well-formed networks', () => {
    expect(validateNetwork(net([], []))).toEqual({ valid: true, issues: [] })
    expect(validateNetwork(net([person('a'), person('b')], [conn('1', 'a', 'b')])).valid).toBe(true)
  })

  it('allows reverse edges (a→b and b→a)', () => {
    const r = validateNetwork(net([person('a'), person('b')], [conn('1', 'a', 'b'), conn('2', 'b', 'a')]))
    expect(r.valid).toBe(true)
  })

  it('detects duplicate person ids', () => {
    const r = validateNetwork(net([person('a'), person('a')], []))
    expect(r.valid).toBe(false)
    expect(r.issues.map((i) => i.code)).toEqual(['DUPLICATE_PERSON_ID'])
    expect(r.issues[0].id).toBe('a')
  })

  it('detects duplicate connection ids', () => {
    const r = validateNetwork(
      net([person('a'), person('b'), person('c')], [conn('1', 'a', 'b'), conn('1', 'b', 'c')]),
    )
    expect(r.issues.map((i) => i.code)).toEqual(['DUPLICATE_CONNECTION_ID'])
  })

  it('detects missing endpoints', () => {
    const r = validateNetwork(net([person('a')], [conn('1', 'a', 'zz'), conn('2', 'yy', 'a')]))
    expect(r.issues.map((i) => i.code)).toEqual(['MISSING_ENDPOINT', 'MISSING_ENDPOINT'])
    expect(r.issues.map((i) => i.id)).toEqual(['1', '2'])
  })

  it('detects self loops', () => {
    const r = validateNetwork(net([person('a')], [conn('1', 'a', 'a')]))
    expect(r.issues.map((i) => i.code)).toEqual(['SELF_LOOP'])
  })

  it('detects duplicate directed edges', () => {
    const r = validateNetwork(net([person('a'), person('b')], [conn('1', 'a', 'b'), conn('2', 'a', 'b')]))
    expect(r.issues.map((i) => i.code)).toEqual(['DUPLICATE_EDGE'])
    expect(r.issues[0].id).toBe('2')
  })

  it('reports issues in order of appearance', () => {
    const r = validateNetwork(
      net([person('a'), person('a')], [conn('1', 'a', 'a'), conn('1', 'a', 'q')]),
    )
    expect(r.issues.map((i) => i.code)).toEqual([
      'DUPLICATE_PERSON_ID',
      'SELF_LOOP',
      'DUPLICATE_CONNECTION_ID',
      'MISSING_ENDPOINT',
    ])
  })
})
