import { describe, it, expect, vi, afterEach } from 'vitest'
import { getOnlineSnapshot, subscribeOnline } from '@/pwa/useOnlineStatus'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('online status', () => {
  it('snapshot reflects navigator.onLine', () => {
    const spy = vi.spyOn(navigator, 'onLine', 'get')
    spy.mockReturnValue(false)
    expect(getOnlineSnapshot()).toBe(false)
    spy.mockReturnValue(true)
    expect(getOnlineSnapshot()).toBe(true)
  })

  it('notifies subscribers on online/offline events and stops after unsubscribe', () => {
    const cb = vi.fn()
    const unsubscribe = subscribeOnline(cb)
    window.dispatchEvent(new Event('offline'))
    window.dispatchEvent(new Event('online'))
    expect(cb).toHaveBeenCalledTimes(2)
    unsubscribe()
    window.dispatchEvent(new Event('offline'))
    expect(cb).toHaveBeenCalledTimes(2)
  })
})
