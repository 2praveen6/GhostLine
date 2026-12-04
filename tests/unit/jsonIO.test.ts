import { describe, expect, it } from 'vitest'
import { MAX_IMPORT_BYTES, exportFileName, exportProject, parseImport } from '@/storage/jsonIO'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import type { ExportFile, FailureScenario, Network } from '@/types'

const NOW = new Date('2025-01-01T00:00:00Z')
const NO_FAIL: FailureScenario = { unavailablePersonIds: [], failedChannels: [], failedConnectionIds: [] }
const base = (): Network => SAMPLE_SCENARIOS[0].build()

function file(patch: (f: ExportFile) => void = () => undefined): string {
  const f = JSON.parse(
    exportProject({ name: 'T', network: base(), failures: NO_FAIL, backupBudget: 3 }, NOW),
  ) as ExportFile
  patch(f)
  return JSON.stringify(f)
}

const errorsOf = (text: string): string[] => {
  const r = parseImport(text)
  if (r.ok) throw new Error('expected failure')
  return r.errors
}

describe('jsonIO', () => {
  it.each(SAMPLE_SCENARIOS.map((s) => [s.name, s] as const))('round-trips %s', (_n, s) => {
    const data = {
      name: s.name,
      network: s.build(),
      failures: { unavailablePersonIds: ['p01'], failedChannels: ['Radio' as const], failedConnectionIds: ['c001'] },
      backupBudget: 5,
    }
    const r = parseImport(exportProject(data, NOW))
    expect(r.ok && r.data).toEqual(data)
  })

  it('exports only project data', () => {
    const f = JSON.parse(file()) as Record<string, unknown>
    expect(Object.keys(f).sort()).toEqual(['exportedAt', 'format', 'project', 'version'])
    expect(Object.keys(f.project as object).sort()).toEqual(['backupBudget', 'failures', 'name', 'network'])
  })

  it('rejects non-JSON, wrong format, other versions', () => {
    expect(errorsOf('nope')).toEqual(['File is not valid JSON.'])
    expect(errorsOf(file((f) => ((f as { format: string }).format = 'x')))).toEqual(['Not a GhostLine export file.'])
    expect(errorsOf(file((f) => ((f as { version: number }).version = 2)))).toEqual(['Unsupported export version 2.'])
  })

  it('rejects unknown keys, missing fields, wrong types', () => {
    expect(errorsOf(file((f) => Object.assign(f, { extra: 1 }))).length).toBeGreaterThan(0)
    expect(errorsOf(file((f) => Object.assign(f.project, { extra: 1 }))).length).toBeGreaterThan(0)
    expect(errorsOf(file((f) => delete (f.project as Partial<typeof f.project>).failures)).join()).toContain('project.failures')
    expect(errorsOf(file((f) => ((f.project as { backupBudget: unknown }).backupBudget = 'x')))[0]).toContain('backupBudget')
    expect(errorsOf(file((f) => (f.project.backupBudget = 501))).length).toBeGreaterThan(0)
  })

  it('rejects files over 1 MB', () => {
    expect(errorsOf('x'.repeat(MAX_IMPORT_BYTES + 1))).toEqual(['File is larger than 1 MB.'])
  })

  it('rejects too many people or connections', () => {
    const people = Array.from({ length: 101 }, (_, i) => ({
      id: `q${i}`, name: 'n', role: 'member' as const, available: true, position: { x: 0, y: 0 },
    }))
    expect(errorsOf(file((f) => (f.project.network.people = people)))[0]).toContain('people')
    const conns = Array.from({ length: 501 }, (_, i) => ({
      id: `k${i}`, from: 'p01', to: 'p02', channel: 'SMS' as const, isBackup: false,
    }))
    expect(errorsOf(file((f) => (f.project.network.connections = conns)))[0]).toContain('connections')
  })

  it('rejects network integrity problems', () => {
    expect(errorsOf(file((f) => f.project.network.people.push({ ...f.project.network.people[0] }))).join()).toContain('Duplicate person')
    expect(errorsOf(file((f) => (f.project.network.connections[0].to = 'ghost'))).join()).toContain('missing person')
    expect(errorsOf(file((f) => (f.project.network.connections[0].to = f.project.network.connections[0].from))).join()).toContain('itself')
    expect(
      errorsOf(file((f) => f.project.network.connections.push({ ...f.project.network.connections[0], id: 'dupe' }))).join(),
    ).toContain('Duplicate connection from')
  })

  it('rejects failures referencing unknown ids', () => {
    expect(errorsOf(file((f) => (f.project.failures.unavailablePersonIds = ['zzz']))).join()).toContain('unknown person')
    expect(errorsOf(file((f) => (f.project.failures.failedConnectionIds = ['zzz']))).join()).toContain('unknown connection')
  })

  it('builds safe file names', () => {
    expect(exportFileName('Small School #1!')).toBe('small-school-1.ghostline.json')
    expect(exportFileName('--A  B--')).toBe('a-b.ghostline.json')
    expect(exportFileName('???')).toBe('ghostline-network.ghostline.json')
    expect(exportFileName('')).toBe('ghostline-network.ghostline.json')
  })
})
