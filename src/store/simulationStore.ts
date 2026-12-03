import { create } from 'zustand'
import type { SimulationResult, FailureMode, NodeId, EdgeId } from '@/types'

interface SimulationState {
  result: SimulationResult | null
  mode: FailureMode
  targetId: NodeId | EdgeId | null
  running: boolean

  setResult: (result: SimulationResult | null) => void
  setMode: (mode: FailureMode) => void
  setTarget: (id: NodeId | EdgeId | null) => void
  setRunning: (running: boolean) => void
  clear: () => void
}

export const useSimulationStore = create<SimulationState>()((set) => ({
  result: null,
  mode: 'node',
  targetId: null,
  running: false,

  setResult: (result) => set({ result }),
  setMode: (mode) => set({ mode }),
  setTarget: (targetId) => set({ targetId }),
  setRunning: (running) => set({ running }),
  clear: () => set({ result: null, targetId: null, running: false }),
}))
