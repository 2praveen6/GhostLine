import { describe, expect, it } from 'vitest'
import { DRILLS, checkDiagnosis, getDrill, runDrill } from '@/engine/drills'
import { EMPTY_FAILURES } from '@/engine/failures'
import { multiSourceBFS } from '@/engine/reachability'
import { computeRecoveryPlan } from '@/engine/recovery'
import { rankCriticalMembers } from '@/engine/stressTest'
import { SAMPLE_SCENARIOS } from '@/scenarios'

const buildFor = (scenarioId: string) => SAMPLE_SCENARIOS.find((s) => s.id === scenarioId)!.build()

describe('drill definitions', () => {
  it('has three drills, one per sample scenario', () => {
    expect(DRILLS.map((d) => d.scenarioId)).toEqual(SAMPLE_SCENARIOS.map((s) => s.id))
  })

  it('key relay: picks the top non-coordinator from the ranking', () => {
    const def = getDrill('key-relay-unavailable')!
    const net = buildFor(def.scenarioId)
    const roles = new Map(net.people.map((p) => [p.id, p.role]))
    const top = rankCriticalMembers(net).find((m) => roles.get(m.personId) !== 'coordinator')!
    expect(def.failure.pick(net)).toEqual({
      unavailablePersonIds: [top.personId],
      failedChannels: [],
      failedConnectionIds: [],
    })
    expect(def.failure.pick(net)).toEqual(def.failure.pick(buildFor(def.scenarioId)))
  })

  it('sms outage: fails the SMS channel only', () => {
    const def = getDrill('sms-outage')!
    expect(def.failure.pick(buildFor(def.scenarioId))).toEqual({
      unavailablePersonIds: [],
      failedChannels: ['SMS'],
      failedConnectionIds: [],
    })
  })

  it('bridge failure: top critical member plus Radio channel', () => {
    const def = getDrill('bridge-failure')!
    const net = buildFor(def.scenarioId)
    const top = rankCriticalMembers(net)[0]
    expect(def.failure.pick(net)).toEqual({
      unavailablePersonIds: [top.personId],
      failedChannels: ['Radio'],
      failedConnectionIds: [],
    })
  })

  it('falls back to EMPTY_FAILURES for an empty network (key relay)', () => {
    const def = getDrill('key-relay-unavailable')!
    const empty = { id: 'e', name: 'e', people: [], connections: [] }
    expect(def.failure.pick(empty)).toEqual(EMPTY_FAILURES)
  })
})

describe.each(DRILLS.map((d) => [d.id, d] as const))('runDrill %s', (_id, def) => {
  const net = buildFor(def.scenarioId)

  it('matches direct engine calls', () => {
    const report = runDrill(def, 2)
    const failures = def.failure.pick(net)
    const base = multiSourceBFS(net)
    const after = multiSourceBFS(net, failures)
    const plan = computeRecoveryPlan(net, [{ id: def.id, label: 'x', failures }], 2)
    expect(report.failures).toEqual(failures)
    expect(report.debrief.baseline).toBe(base.reachability)
    expect(report.debrief.afterFailure).toBe(after.reachability)
    expect(report.debrief.recovered).toBe(plan.outcomes[0].recoveredReachability)
    expect(report.revive.steps.map((s) => s.connectionId)).toEqual(plan.steps.map((s) => s.connectionId))
    expect(report.diagnosis.topCritical).toEqual(rankCriticalMembers(net, failures).slice(0, 3))
  })

  it('has consistent recovery and lost-member sets', () => {
    const report = runDrill(def, 3)
    const failures = def.failure.pick(net)
    const base = multiSourceBFS(net)
    const after = multiSourceBFS(net, failures)
    const recovered = multiSourceBFS(net, failures, new Set(report.revive.steps.map((s) => s.connectionId)))
    expect(recovered.reachedCount).toBeGreaterThanOrEqual(after.reachedCount)
    for (const m of report.diagnosis.lostMembers) {
      expect(base.reached).toContain(m.id)
      expect(after.isolated).toContain(m.id)
    }
    const backups = new Set(net.connections.filter((c) => c.isBackup).map((c) => c.id))
    for (const s of report.revive.steps) expect(backups.has(s.connectionId)).toBe(true)
    expect(report.debrief.membersRestored.length + report.debrief.membersStillUnreached.length).toBe(
      after.isolated.length,
    )
  })

  it('budget 0 yields no steps and recovered equals after-failure', () => {
    const report = runDrill(def, 0)
    expect(report.revive.steps).toHaveLength(0)
    expect(report.debrief.recovered).toBe(report.debrief.afterFailure)
  })

  it('is deterministic and does not mutate sample networks', () => {
    const before = JSON.stringify(buildFor(def.scenarioId))
    const a = runDrill(def, 2)
    const b = runDrill(def, 2)
    expect(a).toEqual(b)
    expect(JSON.stringify(buildFor(def.scenarioId))).toBe(before)
    expect(JSON.stringify(a.network)).toBe(before)
  })
})

describe('checkDiagnosis', () => {
  it('splits guesses into correct, missed and wrong', () => {
    const report = runDrill(getDrill('sms-outage')!, 2)
    const lost = report.diagnosis.lostMembers.map((m) => m.id)
    expect(lost.length).toBeGreaterThan(1)
    const notLost = report.network.people.find((p) => !lost.includes(p.id))!.id
    const result = checkDiagnosis(report, [lost[0], notLost])
    expect(result.correct).toEqual([lost[0]])
    expect(result.wrong).toEqual([notLost])
    expect(result.missed).toEqual(lost.slice(1).sort())
  })

  it('empty guess misses everything', () => {
    const report = runDrill(getDrill('sms-outage')!, 2)
    const r = checkDiagnosis(report, [])
    expect(r.correct).toEqual([])
    expect(r.wrong).toEqual([])
    expect(r.missed).toHaveLength(report.diagnosis.lostMembers.length)
  })
})
