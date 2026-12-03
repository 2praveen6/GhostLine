import type { Scenario } from '@/types'
import { ScenarioSchema } from '@/schemas'

const STORAGE_KEY = 'ghostline:scenarios'

function readAll(): Record<string, Scenario> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, Scenario>
  } catch {
    return {}
  }
}

function writeAll(data: Record<string, Scenario>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function listScenarios(): Scenario[] {
  return Object.values(readAll())
}

export function loadScenario(id: string): Scenario | undefined {
  return readAll()[id]
}

export function saveScenario(scenario: Scenario): void {
  const parsed = ScenarioSchema.safeParse(scenario)
  if (!parsed.success) {
    console.error('saveScenario: validation failed', parsed.error)
    return
  }
  const all = readAll()
  all[scenario.id] = parsed.data
  writeAll(all)
}

export function deleteScenario(id: string): void {
  const all = readAll()
  delete all[id]
  writeAll(all)
}

export function exportScenarioJSON(scenario: Scenario): string {
  return JSON.stringify(scenario, null, 2)
}

export function importScenarioJSON(json: string): Scenario | null {
  try {
    const raw = JSON.parse(json)
    const parsed = ScenarioSchema.safeParse(raw)
    if (!parsed.success) {
      console.error('importScenarioJSON: validation failed', parsed.error)
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}
