import { useMemo } from 'react'
import { create } from 'zustand'
import type {
  ChannelType,
  Project,
  ProjectData,
  ProjectSummary,
  CriticalMember,
  CriticalitySplit,
  FailureScenario,
  Network,
  LabeledScenario,
  Person,
  ReachabilityResult,
  RecoveryPlan,
  ValidationResult,
  SignalKit,
  GraphStatusResult,
} from '@/types'
import { buildSignalKit } from '@/engine/signalKit'
import { EMPTY_FAILURES, isConnectionActive } from '@/engine/failures'
import { communicationDepth, multiSourceBFS } from '@/engine/reachability'
import { applyRecoveryPlan, computeRecoveryPlan } from '@/engine/recovery'
import { buildScenarioOptions, pickScenarios } from './revivalScenarios'
import { rankCriticalMembers, splitCriticality } from '@/engine/stressTest'
import { validateNetwork } from '@/engine/validation'
import { DEMO_SCENARIO_ID, SAMPLE_SCENARIOS } from '@/scenarios'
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
import { ProjectNameSchema } from '@/schemas'
import { computeGraphStatus, withPersonMoved } from './graphStatus'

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

export interface PersistenceState {
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  message: string | null
  lastSavedAt: string | null
}

type DemoSnapshot = Pick<
  NetworkState,
  'original' | 'failures' | 'selectedScenarioId' | 'backupBudget' | 'selectedScenarioKeys'
  | 'revivalHistory' | 'revivalBase'
>

interface NetworkState {
  currentProjectId: string | null
  currentProjectName: string
  projects: ProjectSummary[]
  persistence: PersistenceState
  /** True while a project is being loaded into the store; autosave ignores these changes. */
  hydrating: boolean
  initPersistence: () => Promise<void>
  saveCurrentProject: () => Promise<boolean>
  newProject: (name: string, scenarioId: string) => Promise<string | null>
  openProject: (id: string) => Promise<string | null>
  renameCurrentOrProject: (id: string, name: string) => Promise<string | null>
  removeProject: (id: string) => Promise<void>
  importProjectData: (data: ProjectData, mode: 'replace' | 'new') => Promise<string | null>
  refreshProjects: () => Promise<void>
  original: Network
  failures: FailureScenario
  selectedScenarioId: string
  backupBudget: number
  selectedScenarioKeys: string[]
  revivalHistory: Network[]
  revivalBase: Network | null
  demoSnapshot: DemoSnapshot | null
  beginDemo: () => void
  endDemo: () => void
  setBackupBudget: (n: number) => void
  toggleScenarioKey: (key: string) => void
  setScenarioKeys: (keys: string[]) => void
  applyRecommendations: (connectionIds: string[]) => void
  undoRevival: () => void
  resetRevival: () => void
  loadScenario: (id: string) => void
  addPerson: (name: string, role: Person['role']) => string | null
  updatePerson: (id: string, patch: Partial<Pick<Person, 'name' | 'role' | 'available'>>) => void
  removePerson: (id: string) => void
  movePerson: (id: string, position: { x: number; y: number }) => void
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

export const useNetworkStore = create<NetworkState>((set, get) => {
  /** Load a project into the store without triggering autosave. */
  const hydrate = (p: Pick<Project, 'id' | 'name' | 'network' | 'failures' | 'backupBudget'>): void => {
    set({ hydrating: true })
    set({
      currentProjectId: p.id,
      currentProjectName: p.name,
      original: p.network,
      failures: p.failures,
      backupBudget: p.backupBudget,
      selectedScenarioKeys: ['current'],
      revivalHistory: [],
      revivalBase: null,
    })
    set({ hydrating: false })
  }

  const fail = (message: string): void =>
    set({ persistence: { ...get().persistence, status: 'error', message } })

  const createAndOpen = async (
    name: string,
    network: Network,
    failures: FailureScenario,
    budget: number,
  ): Promise<Project | null> => {
    const project = await createProject(name, network, failures, budget)
    if (!project) {
      fail('Could not create the project in browser storage.')
      return null
    }
    await setCurrentProjectId(project.id)
    hydrate(project)
    await get().refreshProjects()
    return project
  }

  const createDefault = async (): Promise<Project | null> => {
    const sc = SAMPLE_SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO_ID) ?? SAMPLE_SCENARIOS[0]
    return createAndOpen(sc.name, sc.build(), EMPTY_FAILURES, 3)
  }

  return {
  currentProjectId: null,
  currentProjectName: '',
  projects: [],
  persistence: { status: 'idle', message: null, lastSavedAt: null },
  hydrating: false,

  refreshProjects: async () => {
    set({ projects: await listProjects() })
  },

  saveCurrentProject: async () => {
    const s = get()
    const id = s.currentProjectId
    if (!id || s.hydrating) return false
    const projectData = s.demoSnapshot ?? s
    set({ persistence: { ...s.persistence, status: 'saving', message: null } })
    const existing = await loadProject(id)
    const now = new Date().toISOString()
    const ok = await saveProject({
      id,
      name: s.currentProjectName,
      network: projectData.original,
      failures: projectData.failures,
      backupBudget: projectData.backupBudget,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    })
    if (ok) {
      set({ persistence: { status: 'saved', message: null, lastSavedAt: now } })
      await get().refreshProjects()
    } else {
      fail('Could not save to browser storage.')
    }
    return ok
  },

  initPersistence: async () => {
    set({ persistence: { ...get().persistence, status: 'loading', message: null } })
    const id = await getCurrentProjectId()
    const project = id ? await loadProject(id) : null
    if (project) {
      hydrate(project)
      await get().refreshProjects()
      set({ persistence: { status: 'idle', message: null, lastSavedAt: project.updatedAt } })
      return
    }
    const created = await createDefault()
    if (created) set({ persistence: { status: 'idle', message: null, lastSavedAt: created.updatedAt } })
  },

  newProject: async (name, scenarioId) => {
    const parsed = ProjectNameSchema.safeParse(name)
    if (!parsed.success) return 'Project name must be 1 to 100 characters.'
    await get().saveCurrentProject()
    const found = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId) ?? SAMPLE_SCENARIOS[0]
    const created = await createAndOpen(parsed.data, found.build(), EMPTY_FAILURES, 3)
    return created ? null : 'Could not create the project.'
  },

  openProject: async (id) => {
    if (id === get().currentProjectId) return null
    await get().saveCurrentProject()
    const project = await loadProject(id)
    if (!project) return 'Project could not be loaded (missing or invalid data).'
    await setCurrentProjectId(id)
    hydrate(project)
    set({ persistence: { status: 'idle', message: null, lastSavedAt: project.updatedAt } })
    return null
  },

  renameCurrentOrProject: async (id, name) => {
    if (id === get().currentProjectId) await get().saveCurrentProject()
    const error = await renameProject(id, name)
    if (error) return error
    if (id === get().currentProjectId) set({ currentProjectName: name.trim() })
    await get().refreshProjects()
    return null
  },

  removeProject: async (id) => {
    const wasCurrent = id === get().currentProjectId
    if (!wasCurrent) {
      await deleteProject(id)
      await get().refreshProjects()
      return
    }
    set({ hydrating: true })
    await deleteProject(id)
    const remaining = await listProjects()
    let opened = false
    for (const r of remaining) {
      const p = await loadProject(r.id)
      if (p) {
        await setCurrentProjectId(p.id)
        hydrate(p)
        opened = true
        break
      }
    }
    if (!opened) await createDefault()
    set({ hydrating: false, currentProjectId: get().currentProjectId })
    await get().refreshProjects()
  },

  importProjectData: async (data, mode) => {
    if (mode === 'new') {
      await get().saveCurrentProject()
      const created = await createAndOpen(data.name, data.network, data.failures, data.backupBudget)
      return created ? null : 'Could not import the project.'
    }
    set({
      original: data.network,
      failures: data.failures,
      backupBudget: data.backupBudget,
      selectedScenarioKeys: ['current'],
      revivalHistory: [],
      revivalBase: null,
    })
    await get().saveCurrentProject()
    return null
  },

  original: buildScenario(DEFAULT_SCENARIO_ID),
  failures: EMPTY_FAILURES,
  selectedScenarioId: DEFAULT_SCENARIO_ID,

  backupBudget: 3,
  selectedScenarioKeys: ['current'],
  revivalHistory: [],
  revivalBase: null,
  demoSnapshot: null,

  beginDemo: () => {
    const state = get()
    if (state.demoSnapshot) return
    const {
      original, failures, selectedScenarioId, backupBudget, selectedScenarioKeys, revivalHistory, revivalBase,
    } = state
    set({
      demoSnapshot: {
        original, failures, selectedScenarioId, backupBudget, selectedScenarioKeys, revivalHistory, revivalBase,
      },
      original: buildScenario(DEMO_SCENARIO_ID),
      failures: EMPTY_FAILURES,
      selectedScenarioId: DEMO_SCENARIO_ID,
      backupBudget: 3,
      selectedScenarioKeys: ['current'],
      revivalHistory: [],
      revivalBase: null,
    })
    // Flush edits made just before entering the demo, even if the autosave timer has not fired.
    void get().saveCurrentProject()
  },

  endDemo: () => {
    const snapshot = get().demoSnapshot
    if (snapshot) set({ ...snapshot, demoSnapshot: null })
  },

  setBackupBudget: (n) =>
    set({ backupBudget: Number.isFinite(n) ? Math.min(500, Math.max(0, Math.floor(n))) : 0 }),

  toggleScenarioKey: (key) =>
    set((s) => ({ selectedScenarioKeys: toggle(s.selectedScenarioKeys, key) })),

  setScenarioKeys: (keys) => set({ selectedScenarioKeys: [...keys] }),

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

  movePerson: (id, position) =>
    set((s) => {
      const next = withPersonMoved(s.original, id, position)
      return next === s.original ? {} : { original: next }
    }),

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
  }
})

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

export interface GraphStatusOptions {
  failures?: FailureScenario
  activeBackupIds?: readonly string[]
}

/** Per-node statuses and failed/active link ids from the engine for the current network. */
export function useGraphStatus(options?: GraphStatusOptions): GraphStatusResult {
  const original = useNetworkStore((s) => s.original)
  const storeFailures = useNetworkStore((s) => s.failures)
  const failures = options?.failures ?? storeFailures
  const activeBackupIds = options?.activeBackupIds
  return useMemo(
    () => computeGraphStatus(original, failures, activeBackupIds),
    [original, failures, activeBackupIds],
  )
}

export function useCriticalMembers(limit = 10): CriticalMember[] {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  return useMemo(
    () => rankCriticalMembers(original, failures).slice(0, limit),
    [original, failures, limit],
  )
}

export function useCriticality(): CriticalitySplit {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  return useMemo(() => splitCriticality(original, failures), [original, failures])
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

export function useSignalKit(): SignalKit {
  const network = useNetworkStore((s) =>
    s.demoSnapshot && s.revivalHistory.length > 0 ? s.revivalHistory[0] : s.original,
  )
  const failures = useNetworkStore((s) => s.failures)
  const budget = useNetworkStore((s) => s.backupBudget)
  const keys = useNetworkStore((s) => s.selectedScenarioKeys)
  return useMemo(
    () => buildSignalKit(network, failures, budget, pickScenarios(buildScenarioOptions(network, failures), keys), new Date()),
    [network, failures, budget, keys],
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
