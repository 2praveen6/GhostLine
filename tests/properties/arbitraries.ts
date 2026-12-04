import fc from 'fast-check'
import type {
  ChannelType,
  Connection,
  FailureScenario,
  LabeledScenario,
  Network,
} from '@/types'

export const CHANNELS: ChannelType[] = ['Phone', 'SMS', 'Email', 'Radio']

export interface RecoveryInput {
  network: Network
  scenarios: LabeledScenario[]
  budget: number
}

/** Network + scenarios + budget for recovery properties (p0 is always a coordinator). */
export const recoveryInputArb: fc.Arbitrary<RecoveryInput> = fc
  .integer({ min: 2, max: 8 })
  .chain((n) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`)
    const idArb = fc.constantFrom(...ids)
    const edgeArb = fc.record({
      from: idArb,
      to: idArb,
      channel: fc.constantFrom(...CHANNELS),
      isBackup: fc.boolean(),
    })
    const scenarioArb = fc.record({
      p: fc.subarray(ids),
      ch: fc.subarray(CHANNELS),
    })
    return fc.record({
      roles: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      edges: fc.array(edgeArb, { maxLength: 20 }),
      scenarios: fc.array(scenarioArb, { minLength: 1, maxLength: 3 }),
      budget: fc.integer({ min: 0, max: 6 }),
    }).map(({ roles, edges, scenarios, budget }): RecoveryInput => {
      const connections: Connection[] = edges.map((e, i) => ({ id: `c${String(i).padStart(2, '0')}`, ...e }))
      return {
        network: {
          id: 'n',
          name: 'n',
          people: ids.map((id, i) => ({
            id,
            name: id,
            role: i === 0 || roles[i] ? 'coordinator' : 'member',
            available: true,
            position: { x: 0, y: 0 },
          })),
          connections,
        },
        scenarios: scenarios.map((s, i) => ({
          id: `s${i}`,
          label: `s${i}`,
          failures: {
            unavailablePersonIds: s.p,
            failedChannels: s.ch,
            failedConnectionIds: [],
          },
        })),
        budget,
      }
    })
  })

export interface ReachInput {
  network: Network
  failures: FailureScenario
  activeBackupIds: string[]
}

/** Arbitrary networks (may have no coordinators, self loops, duplicate edges, cycles). */
export const reachInputArb: fc.Arbitrary<ReachInput> = fc.integer({ min: 0, max: 9 }).chain((n) => {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`)
  const edgeArb =
    n === 0
      ? fc.constant([] as Array<{ from: string; to: string; channel: ChannelType; isBackup: boolean }>)
      : fc.array(
          fc.record({
            from: fc.constantFrom(...ids),
            to: fc.constantFrom(...ids),
            channel: fc.constantFrom(...CHANNELS),
            isBackup: fc.boolean(),
          }),
          { maxLength: 25 },
        )
  return fc
    .record({
      roles: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      avail: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      edges: edgeArb,
      failedPeople: fc.subarray(ids),
      failedChannels: fc.subarray(CHANNELS),
      failedConnSel: fc.array(fc.nat(30), { maxLength: 5 }),
      backupSel: fc.array(fc.nat(30), { maxLength: 5 }),
    })
    .map((r): ReachInput => {
      const connections: Connection[] = r.edges.map((e, i) => ({ id: `c${i}`, ...e }))
      const pick = (sel: number[]): string[] => [
        ...new Set(sel.filter((i) => i < connections.length).map((i) => `c${i}`)),
      ]
      return {
        network: {
          id: 'n',
          name: 'n',
          people: ids.map((id, i) => ({
            id,
            name: id,
            role: r.roles[i] ? 'coordinator' : 'member',
            available: r.avail[i],
            position: { x: i, y: 0 },
          })),
          connections,
        },
        failures: {
          unavailablePersonIds: r.failedPeople,
          failedChannels: r.failedChannels,
          failedConnectionIds: pick(r.failedConnSel),
        },
        activeBackupIds: pick(r.backupSel),
      }
    })
})
