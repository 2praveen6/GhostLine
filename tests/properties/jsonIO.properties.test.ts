import { describe, it } from 'vitest'
import fc from 'fast-check'
import { exportProject, parseImport } from '@/storage/jsonIO'
import type { ChannelType, Connection, Person, ProjectData } from '@/types'

const channel = fc.constantFrom<ChannelType>('Phone', 'SMS', 'Email', 'Radio')

const projectArb: fc.Arbitrary<ProjectData> = fc
  .integer({ min: 0, max: 8 })
  .chain((n) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`)
    const pairs: Array<[string, string]> = []
    for (const a of ids) for (const b of ids) if (a !== b) pairs.push([a, b])
    return fc.record({
      name: fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim() === s && s.length > 0),
      people: fc.tuple(...ids.map((id) =>
        fc.record({
          id: fc.constant(id),
          name: fc.string({ minLength: 1, maxLength: 20 }),
          role: fc.constantFrom<Person['role']>('coordinator', 'member'),
          available: fc.boolean(),
          position: fc.record({ x: fc.integer({ min: -1000, max: 1000 }), y: fc.integer({ min: -1000, max: 1000 }) }),
        }),
      )) as fc.Arbitrary<Person[]>,
      edges: fc.subarray(pairs).chain((sub) =>
        fc.tuple(...sub.map(([from, to], i) =>
          fc.record({ id: fc.constant(`c${i}`), from: fc.constant(from), to: fc.constant(to), channel, isBackup: fc.boolean() }),
        )) as fc.Arbitrary<Connection[]>,
      ),
      unavailable: fc.subarray(ids),
      channels: fc.subarray<ChannelType>(['Phone', 'SMS', 'Email', 'Radio']),
      budget: fc.integer({ min: 0, max: 500 }),
    })
  })
  .chain((r) =>
    fc.subarray(r.edges.map((e) => e.id)).map(
      (failedConnectionIds): ProjectData => ({
        name: r.name,
        network: { id: 'net', name: 'Net', people: r.people, connections: r.edges },
        failures: { unavailablePersonIds: r.unavailable, failedChannels: r.channels, failedConnectionIds },
        backupBudget: r.budget,
      }),
    ),
  )

describe('JSON import/export properties', () => {
  // Feature: ghostline, Property: JSON round trip
  it('parseImport(exportProject(p)) returns p', () => {
    fc.assert(
      fc.property(projectArb, (p) => {
        const r = parseImport(exportProject(p))
        return r.ok && JSON.stringify(r.data) === JSON.stringify(p)
      }),
      { seed: 42, numRuns: 100 },
    )
  })
})
