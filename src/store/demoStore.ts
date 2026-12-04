import { create } from 'zustand'

export const DEMO_STEP_COUNT = 5

interface DemoState {
  active: boolean
  /** Zero-based step index. */
  step: number
  start: () => void
  next: () => void
  back: () => void
  exit: () => void
}

export const useDemoStore = create<DemoState>((set) => ({
  active: false,
  step: 0,
  start: () => set({ active: true, step: 0 }),
  next: () => set((s) => ({ step: Math.min(DEMO_STEP_COUNT - 1, s.step + 1) })),
  back: () => set((s) => ({ step: Math.max(0, s.step - 1) })),
  exit: () => set({ active: false, step: 0 }),
}))
