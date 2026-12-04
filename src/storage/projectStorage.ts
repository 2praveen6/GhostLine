import type { FailureScenario, Network, Project, ProjectSummary } from '@/types'
import { ProjectNameSchema, ProjectSchema } from '@/schemas'
import { validateNetwork } from '@/engine/validation'
import { getDb, type GhostLineDb } from './db'

const CURRENT_KEY = 'currentProjectId'

/** Validates a project record. Returns the parsed project or null (issues are logged). */
function validateProject(raw: unknown): Project | null {
  const parsed = ProjectSchema.safeParse(raw)
  if (!parsed.success) {
    console.error('Invalid project record:', parsed.error.issues)
    return null
  }
  const check = validateNetwork(parsed.data.network)
  if (!check.valid) {
    console.error('Invalid project network:', check.issues)
    return null
  }
  return parsed.data
}

export async function listProjects(db: GhostLineDb = getDb()): Promise<ProjectSummary[]> {
  try {
    const rows = await db.projects.toArray()
    return rows
      .map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt }))
      .sort((a, b) =>
        a.updatedAt === b.updatedAt
          ? a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0
          : a.updatedAt < b.updatedAt
            ? 1
            : -1,
      )
  } catch (e) {
    console.error('listProjects failed:', e)
    return []
  }
}

export async function loadProject(id: string, db: GhostLineDb = getDb()): Promise<Project | null> {
  try {
    const raw: unknown = await db.projects.get(id)
    if (raw === undefined) return null
    return validateProject(raw)
  } catch (e) {
    console.error('loadProject failed:', e)
    return null
  }
}

export async function saveProject(project: Project, db: GhostLineDb = getDb()): Promise<boolean> {
  try {
    const valid = validateProject(project)
    if (!valid) return false
    await db.projects.put(valid)
    return true
  } catch (e) {
    console.error('saveProject failed:', e)
    return false
  }
}

export async function createProject(
  name: string,
  network: Network,
  failures: FailureScenario,
  budget: number,
  now: Date = new Date(),
  db: GhostLineDb = getDb(),
): Promise<Project | null> {
  try {
    const base = `proj-${now.getTime().toString(36)}`
    let counter = 1
    let id = `${base}-${counter}`
    while (await db.projects.get(id)) {
      counter += 1
      id = `${base}-${counter}`
    }
    const iso = now.toISOString()
    const project: Project = {
      id,
      name: name.trim(),
      network,
      failures,
      backupBudget: budget,
      createdAt: iso,
      updatedAt: iso,
    }
    return (await saveProject(project, db)) ? project : null
  } catch (e) {
    console.error('createProject failed:', e)
    return null
  }
}

/** Returns an error message, or null on success. */
export async function renameProject(
  id: string,
  name: string,
  db: GhostLineDb = getDb(),
  now: Date = new Date(),
): Promise<string | null> {
  const trimmed = name.trim()
  if (!trimmed) return 'Project name is required.'
  if (trimmed.length > 100) return 'Project name must be 100 characters or fewer.'
  if (!ProjectNameSchema.safeParse(trimmed).success) return 'Invalid project name.'
  try {
    const existing = await loadProject(id, db)
    if (!existing) return 'Project not found.'
    const ok = await saveProject({ ...existing, name: trimmed, updatedAt: now.toISOString() }, db)
    return ok ? null : 'Could not save the project name.'
  } catch (e) {
    console.error('renameProject failed:', e)
    return 'Could not rename the project.'
  }
}

export async function deleteProject(id: string, db: GhostLineDb = getDb()): Promise<boolean> {
  try {
    await db.projects.delete(id)
    if ((await getCurrentProjectId(db)) === id) await setCurrentProjectId(null, db)
    return true
  } catch (e) {
    console.error('deleteProject failed:', e)
    return false
  }
}

export async function getCurrentProjectId(db: GhostLineDb = getDb()): Promise<string | null> {
  try {
    const rec = await db.meta.get(CURRENT_KEY)
    return rec && typeof rec.value === 'string' && rec.value ? rec.value : null
  } catch (e) {
    console.error('getCurrentProjectId failed:', e)
    return null
  }
}

export async function setCurrentProjectId(
  id: string | null,
  db: GhostLineDb = getDb(),
): Promise<boolean> {
  try {
    if (id === null) await db.meta.delete(CURRENT_KEY)
    else await db.meta.put({ key: CURRENT_KEY, value: id })
    return true
  } catch (e) {
    console.error('setCurrentProjectId failed:', e)
    return false
  }
}
