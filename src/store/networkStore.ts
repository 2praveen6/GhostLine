import { useMemo } from 'react'
import { create } from 'zustand'
import type {
  ChannelType,
  CriticalMember,
  FailureScenario,
  Network,
  LabeledScenario,
  Person,
  ReachabilityResult,
  RecoveryPlan,
  ValidationResult,
} from '@/types'
import { EMPTY_FAILURES, isConnectionActive } from '@/engine/failures'
import { communicationDepth, multiSourceBFS } from '@/engine/reachability'
import { applyRecoveryPlan, computeRecoveryPlan } from '@/engine/recovery'
import { buildScenarioOptions, pickScenarios } from './revivalScenarios'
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
  backupBudget: number
  selectedScenarioKeys: string[]
  revivalHistory: Network[]
  revivalBase: Network | null
  setBackupBudget: (n: number) => void
  toggleScenarioKey: (key: string) => void
  applyRecommendations: (connectionIds: string[]) => void
  undoRevival: () => void
  resetRevival: () => void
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

  backupBudget: 3,
  selectedScenarioKeys: ['current'],
  revivalHistory: [],
  revivalBase: null,

  setBackupBudget: (n) =>
    set({ backupBudget: Number.isFinite(n) ? Math.min(500, Math.max(0, Math.floor(n))) : 0 }),

  toggleScenarioKey: (key) =>
    set((s) => ({ selectedScenarioKeys: toggle(s.selectedScenarioKeys, key) })),

  applyRecommendations: (connectionIds) =>
    set((s) => {
      if (connectionIds.length === 0) return {}
      return {
        revivalHistory: [...s.revivalHistory, s.original],
        revivalBase: s.revivalBase ?? s.original,
        original: applyRecoveryPlan(s.original, connectionIds),
      }
    }),

  undoRevival: () =>
    set((s) => {
      if (s.revivalHistory.length === 0) return {}
      const previous = s.revivalHistory[s.revivalHistory.length - 1]
      return { original: previous, revivalHistory: s.revivalHistory.slice(0, -1) }
    }),

  resetRevival: () =>
    set((s) =>
      s.revivalBase
        ? { original: s.revivalBase, revivalHistory: [], revivalBase: null }
        : { revivalHistory: [], revivalBase: null },
    ),

  loadScenario: (id) =>
    set({
      original: buildScenario(id),
      failures: EMPTY_FAILURES,
      selectedScenarioId: id,
      revivalHistory: [],
      revivalBase: null,
    }),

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

// ─── Revival Engine selectors ────────────────────────────────────────────────

export function useScenarioOptions(): LabeledScenario[] {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  return useMemo(() => buildScenarioOptions(original, failures), [original, failures])
}

export function useRecoveryPlan(): RecoveryPlan {
  const original = useNetworkStore((s) => s.original)
  const budget = useNetworkStore((s) => s.backupBudget)
  const keys = useNetworkStore((s) => s.selectedScenarioKeys)
  const options = useScenarioOptions()
  return useMemo(
    () => computeRecoveryPlan(original, pickScenarios(options, keys), budget),
    [original, budget, keys, options],
  )
}

export interface RevivalView {
  label: string | null
  failures: FailureScenario
  failedConnectionIds: string[]
  activeBackupIds: string[]
  baseline: ReachabilityResult
  recovered: ReachabilityResult
}

/** Reachability and failed-link data for the first selected scenario, before and after the plan. */
export function useRevivalView(plan: RecoveryPlan): RevivalView {
  const original = useNetworkStore((s) => s.original)
  const keys = useNetworkStore((s) => s.selectedScenarioKeys)
  const options = useScenarioOptions()
  return useMemo(() => {
    const first = pickScenarios(options, keys)[0]
    const failures = first ? first.failures : EMPTY_FAILURES
    const activeBackupIds = plan.steps.map((s) => s.connectionId)
    return {
      label: first ? first.label : null,
      failures,
      failedConnectionIds: original.connections
        .filter((c) => !isConnectionActive(c, original, failures))
        .map((c) => c.id),
      activeBackupIds,
      baseline: multiSourceBFS(original, failures),
      recovered: multiSourceBFS(original, failures, new Set(activeBackupIds)),
    }
  }, [original, keys, options, plan])
}
