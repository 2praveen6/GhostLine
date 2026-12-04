// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDb, type GhostLineDb } from '@/storage/db'
import {
  createProject,
  deleteProject,
  getCurrentProjectId,
  listProjects,
  loadProject,
  renameProject,
  saveProject,
  setCurrentProjectId,
} from '@/storage/projectStorage'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import type { FailureScenario } from '@/types'

let counter = 0
const opened: GhostLineDb[] = []
const fresh = (name = `test-db-${++counter}-${Math.random()}`): GhostLineDb => {
  const db = createDb(name)
  opened.push(db)
  return db
}
const FAIL: FailureScenario = { unavailablePersonIds: ['p01'], failedChannels: ['SMS'], failedConnectionIds: [] }
const net = () => SAMPLE_SCENARIOS[0].build()

afterEach(() => {
  vi.restoreAllMocks()
  while (opened.length) opened.pop()?.close()
})

describe('projectStorage', () => {
  it('creates, lists, loads', async () => {
    const db = fresh()
    const a = await createProject('A', net(), FAIL, 3, new Date('2025-01-01T00:00:00Z'), db)
    const b = await createProject('B', net(), FAIL, 2, new Date('2025-01-02T00:00:00Z'), db)
    expect(a && b).toBeTruthy()
    const list = await listProjects(db)
    expect(list.map((p) => p.name)).toEqual(['B', 'A'])
    expect(await loadProject(a!.id, db)).toEqual(a)
  })

  it('generates unique ids for the same timestamp', async () => {
    const db = fresh()
    const now = new Date('2025-01-01T00:00:00Z')
    const a = await createProject('A', net(), FAIL, 3, now, db)
    const b = await createProject('B', net(), FAIL, 3, now, db)
    expect(a!.id).not.toBe(b!.id)
  })

  it('renames and rejects empty or too long names', async () => {
    const db = fresh()
    const p = (await createProject('A', net(), FAIL, 3, undefined, db))!
    expect(await renameProject(p.id, '  New  ', db)).toBeNull()
    expect((await loadProject(p.id, db))!.name).toBe('New')
    expect(await renameProject(p.id, '   ', db)).toBeTypeOf('string')
    expect(await renameProject(p.id, 'x'.repeat(101), db)).toBeTypeOf('string')
    expect((await loadProject(p.id, db))!.name).toBe('New')
  })

  it('deletes and clears the current id when deleting the current project', async () => {
    const db = fresh()
    const p = (await createProject('A', net(), FAIL, 3, undefined, db))!
    await setCurrentProjectId(p.id, db)
    expect(await getCurrentProjectId(db)).toBe(p.id)
    expect(await deleteProject(p.id, db)).toBe(true)
    expect(await getCurrentProjectId(db)).toBeNull()
    expect(await loadProject(p.id, db)).toBeNull()
  })

  it('restores identical data from a new Dexie instance with the same name', async () => {
    const name = `persist-${Math.random()}`
    const db1 = fresh(name)
    const p = (await createProject('A', net(), FAIL, 4, undefined, db1))!
    await setCurrentProjectId(p.id, db1)
    db1.close()
    const db2 = fresh(name)
    const id = await getCurrentProjectId(db2)
    expect(id).toBe(p.id)
    expect(await loadProject(id!, db2)).toEqual(p)
  })

  it('returns null for corrupted records without throwing', async () => {
    const db = fresh()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await db.table('projects').put({ id: 'bad', name: 5, network: null })
    expect(await loadProject('bad', db)).toBeNull()
  })

  it('returns null for stored records with an invalid network', async () => {
    const db = fresh()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const p = (await createProject('A', net(), FAIL, 3, undefined, db))!
    const bad = { ...p, id: 'dup', network: { ...p.network, people: [...p.network.people, p.network.people[0]] } }
    await db.table('projects').put(bad)
    expect(await loadProject('dup', db)).toBeNull()
  })

  it('rejects saving an invalid network', async () => {
    const db = fresh()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const p = (await createProject('A', net(), FAIL, 3, undefined, db))!
    const n = p.network
    const loop = { ...n, connections: [{ ...n.connections[0], id: 'loop', to: n.connections[0].from }] }
    expect(await saveProject({ ...p, network: loop }, db)).toBe(false)
    expect((await loadProject(p.id, db))!.network).toEqual(n)
  })
})
