import type { ExportFile, Project } from '@/types'
import { EXPORT_FORMAT, EXPORT_VERSION, ExportFileSchema } from '@/schemas'
import { validateNetwork } from '@/engine/validation'

export const MAX_IMPORT_BYTES = 1_000_000
const MAX_ERRORS = 20

export type ImportResult =
  | { ok: true; data: ExportFile['project'] }
  | { ok: false; errors: string[] }

export function exportProject(
  project: Pick<Project, 'name' | 'network' | 'failures' | 'backupBudget'>,
  now: Date = new Date(),
): string {
  const file: ExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    project: {
      name: project.name,
      network: project.network,
      failures: project.failures,
      backupBudget: project.backupBudget,
    },
  }
  return JSON.stringify(file, null, 2)
}

export function exportFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'ghostline-network'}.ghostline.json`
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseImport(text: string): ImportResult {
  try {
    if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
      return { ok: false, errors: ['File is larger than 1 MB.'] }
    }
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      return { ok: false, errors: ['File is not valid JSON.'] }
    }
    if (!isRecord(raw) || raw.format !== EXPORT_FORMAT) {
      return { ok: false, errors: ['Not a GhostLine export file.'] }
    }
    if (raw.version !== EXPORT_VERSION) {
      return { ok: false, errors: [`Unsupported export version ${String(raw.version)}.`] }
    }
    const parsed = ExportFileSchema.safeParse(raw)
    if (!parsed.success) {
      const errors = parsed.error.issues
        .slice(0, MAX_ERRORS)
        .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
      return { ok: false, errors }
    }
    const { project } = parsed.data
    const errors: string[] = validateNetwork(project.network).issues.map((i) => i.message)

    const personIds = new Set(project.network.people.map((p) => p.id))
    const connIds = new Set(project.network.connections.map((c) => c.id))
    for (const id of project.failures.unavailablePersonIds) {
      if (!personIds.has(id)) errors.push(`Failure references unknown person "${id}".`)
    }
    for (const id of project.failures.failedConnectionIds) {
      if (!connIds.has(id)) errors.push(`Failure references unknown connection "${id}".`)
    }
    if (errors.length > 0) return { ok: false, errors: errors.slice(0, MAX_ERRORS) }
    return { ok: true, data: project }
  } catch (e) {
    console.error('parseImport failed:', e)
    return { ok: false, errors: ['Could not read the file.'] }
  }
}

export async function readFileText(file: File): Promise<string> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('File is larger than 1 MB.')
  return file.text()
}
