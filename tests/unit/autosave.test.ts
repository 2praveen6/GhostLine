import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { startAutosave } from '@/storage/autosave'

interface S {
  original: { v: number }
  failures: { v: number }
  backupBudget: number
  currentProjectName: string
  hydrating: boolean
  demoSnapshot?: { v: number } | null
  other: number
}

const make = () =>
  createStore<S>(() => ({
    original: { v: 0 },
    failures: { v: 0 },
    backupBudget: 3,
    currentProjectName: 'P',
    hydrating: false,
    other: 0,
  }))

describe('startAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces rapid changes into one save', () => {
    const store = make()
    const save = vi.fn()
    startAutosave(store, { delayMs: 800, save })
    store.setState({ backupBudget: 4 })
    vi.advanceTimersByTime(400)
    store.setState({ original: { v: 1 } })
    store.setState({ currentProjectName: 'Q' })
    vi.advanceTimersByTime(799)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0][0].currentProjectName).toBe('Q')
  })

  it('ignores unrelated changes, project loads and demo transitions', () => {
    const store = make()
    const save = vi.fn()
    startAutosave(store, { save })
    store.setState({ other: 1 })
    store.setState({ hydrating: true })
    store.setState({ original: { v: 9 } })
    store.setState({ hydrating: false })
    store.setState({ demoSnapshot: { v: 9 }, original: { v: 1 } })
    store.setState({ original: { v: 2 } })
    store.setState({ demoSnapshot: null, original: { v: 9 } })
    vi.advanceTimersByTime(5000)
    expect(save).not.toHaveBeenCalled()
  })

  it('stops saving after unsubscribe', () => {
    const store = make()
    const save = vi.fn()
    const stop = startAutosave(store, { save })
    store.setState({ failures: { v: 1 } })
    stop()
    vi.advanceTimersByTime(5000)
    store.setState({ failures: { v: 2 } })
    vi.advanceTimersByTime(5000)
    expect(save).not.toHaveBeenCalled()
  })
})
