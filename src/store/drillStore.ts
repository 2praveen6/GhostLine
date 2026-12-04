import { useMemo } from 'react'
import { create } from 'zustand'
import type { DrillReport } from '@/types'
import { DRILLS, DRILL_STEPS, getDrill, runDrill } from '@/engine/drills'

export const DEFAULT_DRILL_BUDGET = 2
const MAX_STEP = DRILL_STEPS.length - 1

interface DrillState {
  drillId: string | null
  step: number
  budget: number
  guess: string[]
  startDrill: (id: string) => void
  next: () => void
  back: () => void
  restart: () => void
  exit: () => void
  setBudget: (n: number) => void
  toggleGuess: (id: string) => void
}

export const useDrillStore = create<DrillState>((set) => ({
  drillId: null,
  step: 0,
  budget: DEFAULT_DRILL_BUDGET,
  guess: [],

  startDrill: (id) => {
    if (!DRILLS.some((d) => d.id === id)) return
    set({ drillId: id, step: 0, budget: DEFAULT_DRILL_BUDGET, guess: [] })
  },
  next: () => set((s) => (s.drillId ? { step: Math.min(MAX_STEP, s.step + 1) } : {})),
  back: () => set((s) => (s.drillId ? { step: Math.max(0, s.step - 1) } : {})),
  restart: () => set({ step: 0, guess: [] }),
  exit: () => set({ drillId: null, step: 0, budget: DEFAULT_DRILL_BUDGET, guess: [] }),
  setBudget: (n) =>
    set({ budget: Number.isFinite(n) ? Math.min(10, Math.max(0, Math.floor(n))) : 0 }),
  toggleGuess: (id) =>
    set((s) => ({
      guess: s.guess.includes(id) ? s.guess.filter((g) => g !== id) : [...s.guess, id],
    })),
}))

/** Memoized drill report for the active drill and budget; null when no drill is active. */
export function useDrillReport(): DrillReport | null {
  const drillId = useDrillStore((s) => s.drillId)
  const budget = useDrillStore((s) => s.budget)
  return useMemo(() => {
    const def = drillId ? getDrill(drillId) : undefined
    return def ? runDrill(def, budget) : null
  }, [drillId, budget])
}
