import { useMemo } from 'react'
import { create } from 'zustand'
import type {
  ChannelType,
  CriticalMember,
  FailureScenario,
  Network,
  Person,
  ReachabilityResult,
  ValidationResult,
} from '@/types'
import { EMPTY_FAILURES } from '@/engine/failures'
import { communicationDepth, multiSourceBFS } from '@/engine/reachability'
import { rankCriticalMembers } from '@/engine/stressTest'
import { validateNetwork } from '@/engine/validation'
import { SAMPLE_SCENARIOS } from '@/scenarios'

export const MAX_PEOPLE = 100
export const MAX_CONNECTIONS = 500

const DEFAULT_SCENARIO_ID = SAMPLE_SCENARIOS[0].id

function buildScenario(id: string): Network {
  const found = SAMPLE_SCENARIOS.find((s) => s.id === id) ?? SAMPLE_SCENARIOS[0]
  return found.build()
}

/** Next counter-based id: prefix-(max numeric suffix + 1). */
function nextId(prefix: string, ids: string[]): string {
  let max = 0
  for (const id of ids) {
    const m = /(\d+)$/.exec(id)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `${prefix}-${max + 1}`
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

interface NetworkState {
  original: Network
  failures: FailureScenario
  selectedScenarioId: string
  loadScenario: (id: string) => void
  addPerson: (name: string, role: Person['role']) => string | null
  updatePerson: (id: string, patch: Partial<Pick<Person, 'name' | 'role' | 'available'>>) => void
  removePerson: (id: string) => void
  addConnection: (
    from: string,
    to: string,
    channel: ChannelType,
    isBackup: boolean,
  ) => string | null
  removeConnection: (id: string) => void
  togglePersonUnavailable: (id: string) => void
  toggleChannelFailure: (channel: ChannelType) => void
  toggleConnectionFailure: (id: string) => void
  clearFailures: () => void
}

export const useNetworkStore = create<NetworkState>((set, get) => ({
  original: buildScenario(DEFAULT_SCENARIO_ID),
  failures: EMPTY_FAILURES,
  selectedScenarioId: DEFAULT_SCENARIO_ID,

  loadScenario: (id) =>
    set({ original: buildScenario(id), failures: EMPTY_FAILURES, selectedScenarioId: id }),

  addPerson: (name, role) => {
    const { original } = get()
    const trimmed = name.trim()
    if (!trimmed) return 'Name is required.'
    if (original.people.length >= MAX_PEOPLE) return `Limit of ${MAX_PEOPLE} people reached.`
    const index = original.people.length
    const person: Person = {
      id: nextId('p', original.people.map((p) => p.id)),
      name: trimmed,
      role,
      available: true,
      position: { x: (index % 8) * 160, y: Math.floor(index / 8) * 140 },
    }
    set({ original: { ...original, people: [...original.people, person] } })
    return null
  },

  updatePerson: (id, patch) =>
    set((s) => ({
      original: {
        ...s.original,
        people: s.original.people.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      },
    })),

  removePerson: (id) =>
    set((s) => {
      const removed = new Set(
        s.original.connections.filter((c) => c.from === id || c.to === id).map((c) => c.id),
      )
      return {
        original: {
          ...s.original,
          people: s.original.people.filter((p) => p.id !== id),
          connections: s.original.connections.filter((c) => !removed.has(c.id)),
        },
        failures: {
          ...s.failures,
          unavailablePersonIds: s.failures.unavailablePersonIds.filter((v) => v !== id),
          failedConnectionIds: s.failures.failedConnectionIds.filter((v) => !removed.has(v)),
        },
      }
    }),

  addConnection: (from, to, channel, isBackup) => {
    const { original } = get()
    const ids = new Set(original.people.map((p) => p.id))
    if (!ids.has(from) || !ids.has(to)) return 'Choose both a sender and a receiver.'
    if (from === to) return 'A person cannot connect to themselves.'
    if (original.connections.some((c) => c.from === from && c.to === to)) {
      return 'That directed connection already exists.'
    }
    if (original.connections.length >= MAX_CONNECTIONS) {
      return `Limit of ${MAX_CONNECTIONS} connections reached.`
    }
    const connection = {
      id: nextId('c', original.connections.map((c) => c.id)),
      from,
      to,
      channel,
      isBackup,
    }
    set({ original: { ...original, connections: [...original.connections, connection] } })
    return null
  },

  removeConnection: (id) =>
    set((s) => ({
      original: {
        ...s.original,
        connections: s.original.connections.filter((c) => c.id !== id),
      },
      failures: {
        ...s.failures,
        failedConnectionIds: s.failures.failedConnectionIds.filter((v) => v !== id),
      },
    })),

  togglePersonUnavailable: (id) =>
    set((s) => ({
      failures: {
        ...s.failures,
        unavailablePersonIds: toggle(s.failures.unavailablePersonIds, id),
      },
    })),

  toggleChannelFailure: (channel) =>
    set((s) => ({
      failures: { ...s.failures, failedChannels: toggle(s.failures.failedChannels, channel) },
    })),

  toggleConnectionFailure: (id) =>
    set((s) => ({
      failures: {
        ...s.failures,
        failedConnectionIds: toggle(s.failures.failedConnectionIds, id),
      },
    })),

  clearFailures: () => set({ failures: EMPTY_FAILURES }),
}))

// ─── Derived selector hooks (engine calls live here, not in components) ──────

export function useValidation(): ValidationResult {
  const original = useNetworkStore((s) => s.original)
  return useMemo(() => validateNetwork(original), [original])
}

export interface ScanResult extends ReachabilityResult {
  communicationDepth: number | null
}

export function useScanResult(): ScanResult {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  return useMemo(() => {
    const result = multiSourceBFS(original, failures)
    return { ...result, communicationDepth: communicationDepth(result) }
  }, [original, failures])
}

export function useCriticalMembers(limit = 10): CriticalMember[] {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  return useMemo(
    () => rankCriticalMembers(original, failures).slice(0, limit),
    [original, failures, limit],
  )
}
