import Dexie, { type Table } from 'dexie'
import type { Project } from '@/types'

export interface MetaRecord {
  key: string
  value: string
}

export class GhostLineDb extends Dexie {
  projects!: Table<Project, string>
  meta!: Table<MetaRecord, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      projects: 'id, updatedAt',
      meta: 'key',
    })
  }
}

export function createDb(name = 'ghostline'): GhostLineDb {
  return new GhostLineDb(name)
}

let shared: GhostLineDb | null = null

/** Lazily created shared instance (avoids opening IndexedDB at import time). */
export function getDb(): GhostLineDb {
  if (!shared) shared = createDb()
  return shared
}
