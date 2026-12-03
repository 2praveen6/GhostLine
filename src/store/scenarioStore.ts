import { create } from 'zustand'
import type { Scenario } from '@/types'
import { listScenarios, saveScenario, deleteScenario, loadScenario } from '@/storage/scenarioStorage'

interface ScenarioState {
  scenarios: Scenario[]
  activeId: string | null

  load: () => void
  save: (scenario: Scenario) => void
  remove: (id: string) => void
  setActive: (id: string | null) => void
  getActive: () => Scenario | undefined
}

export const useScenarioStore = create<ScenarioState>()((set, get) => ({
  scenarios: [],
  activeId: null,

  load: () => {
    const scenarios = listScenarios()
    set({ scenarios })
  },

  save: (scenario) => {
    saveScenario(scenario)
    set((s) => {
      const existing = s.scenarios.findIndex((sc) => sc.id === scenario.id)
      if (existing >= 0) {
        const updated = [...s.scenarios]
        updated[existing] = scenario
        return { scenarios: updated }
      }
      return { scenarios: [...s.scenarios, scenario] }
    })
  },

  remove: (id) => {
    deleteScenario(id)
    set((s) => ({ scenarios: s.scenarios.filter((sc) => sc.id !== id) }))
  },

  setActive: (activeId) => set({ activeId }),

  getActive: () => {
    const { scenarios, activeId } = get()
    return scenarios.find((sc) => sc.id === activeId)
  },
}))
