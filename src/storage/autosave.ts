import type { StoreApi } from 'zustand'

interface AutosaveFields {
  original: unknown
  failures: unknown
  backupBudget: number
  currentProjectName: string
  hydrating?: boolean
  demoSnapshot?: unknown
}

export interface AutosaveOptions<S> {
  delayMs?: number
  save: (state: S) => void | Promise<void>
}

/**
 * Debounced autosave. Saves when original, failures, backupBudget or
 * currentProjectName change. Project loads and temporary demo changes are skipped.
 * Returns an unsubscribe function that also cancels any pending save.
 */
export function startAutosave<S extends AutosaveFields>(
  store: Pick<StoreApi<S>, 'subscribe' | 'getState'>,
  { delayMs = 800, save }: AutosaveOptions<S>,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null

  const run = (): void => {
    timer = null
    void Promise.resolve(save(store.getState())).catch((e) => console.error('Autosave failed:', e))
  }

  const unsubscribe = store.subscribe((state, prev) => {
    if (state.hydrating || state.demoSnapshot || prev.demoSnapshot) return
    const changed =
      state.original !== prev.original ||
      state.failures !== prev.failures ||
      state.backupBudget !== prev.backupBudget ||
      state.currentProjectName !== prev.currentProjectName
    if (!changed) return
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(run, delayMs)
  })

  return () => {
    unsubscribe()
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
}
