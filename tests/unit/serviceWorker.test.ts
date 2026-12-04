import { describe, it, expect, vi } from 'vitest'
import code from '../../public/sw.js?raw'

const ORIGIN = 'https://app.test'
const FILES = ['/index.html', '/assets/app.js', '/manifest.webmanifest']

type Handler = (event: any) => void

function makeCaches(initial: string[] = []) {
  const store = new Map<string, Map<string, unknown>>(initial.map((n) => [n, new Map()]))
  const key = (r: unknown) => (typeof r === 'string' ? new URL(r, ORIGIN).pathname : new URL((r as Request).url).pathname)
  return {
    store,
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map())
      const c = store.get(name)!
      return {
        addAll: async (files: string[]) => {
          for (const f of files) c.set(key(f), { body: 'precached ' + f })
        },
        match: async (r: unknown) => c.get(key(r)),
        put: async (r: unknown, res: unknown) => void c.set(key(r), res),
      }
    },
    keys: async () => [...store.keys()],
    delete: async (n: string) => store.delete(n),
  }
}

function setup(opts: { cachesInit?: string[]; fetchImpl?: (...a: any[]) => Promise<any> } = {}) {
  const handlers: Record<string, Handler> = {}
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (t: string, h: Handler) => void (handlers[t] = h),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  }
  const caches = makeCaches(opts.cachesInit)
  const fetchMock = vi.fn(
    opts.fetchImpl ??
      (async (url: unknown) => {
        if (String(url).includes('sw-manifest.json')) {
          return { ok: true, json: async () => ({ version: 'v2', files: FILES }) }
        }
        return { ok: true, type: 'basic', clone() { return this } }
      })
  )
  new Function('self', 'caches', 'fetch', code)(self, caches, fetchMock)
  const run = async (type: 'install' | 'activate') => {
    let p: Promise<unknown> = Promise.resolve()
    handlers[type]({ waitUntil: (x: Promise<unknown>) => void (p = x) })
    await p
  }
  const fetchEvent = (request: Record<string, unknown>) => {
    const respondWith = vi.fn()
    handlers.fetch({ request, respondWith })
    return respondWith
  }
  return { self, caches, fetchMock, run, fetchEvent }
}

describe('service worker', () => {
  it('install precaches every file from the manifest', async () => {
    const t = setup()
    await t.run('install')
    const cache = t.caches.store.get('ghostline-shell-v2')!
    expect([...cache.keys()].sort()).toEqual([...FILES].sort())
    expect(t.self.skipWaiting).toHaveBeenCalled()
  })

  it('install skips gracefully when the manifest is missing', async () => {
    const t = setup({ fetchImpl: async () => ({ ok: false }) })
    await expect(t.run('install')).resolves.not.toThrow()
    expect(t.caches.store.size).toBe(0)
  })

  it('activate deletes only old ghostline-shell caches', async () => {
    const t = setup({ cachesInit: ['ghostline-shell-old', 'other-cache'] })
    await t.run('install')
    await t.run('activate')
    expect([...t.caches.store.keys()].sort()).toEqual(['ghostline-shell-v2', 'other-cache'])
    expect(t.self.clients.claim).toHaveBeenCalled()
  })

  it('serves cached index.html for navigations while offline', async () => {
    let offline = false
    const t = setup({
      fetchImpl: async (url: unknown) => {
        if (offline) throw new TypeError('offline')
        if (String(url).includes('sw-manifest.json')) {
          return { ok: true, json: async () => ({ version: 'v2', files: FILES }) }
        }
        return { ok: true, type: 'basic', clone() { return this } }
      },
    })
    await t.run('install')
    offline = true
    const respondWith = t.fetchEvent({ method: 'GET', url: ORIGIN + '/some/route', mode: 'navigate' })
    expect(respondWith).toHaveBeenCalled()
    const res = await respondWith.mock.calls[0][0]
    expect(res).toEqual({ body: 'precached /index.html' })
  })

  it('does not handle cross-origin or non-GET requests', async () => {
    const t = setup()
    await t.run('install')
    const cross = t.fetchEvent({ method: 'GET', url: 'https://other.example/x.js', mode: 'cors' })
    const post = t.fetchEvent({ method: 'POST', url: ORIGIN + '/api', mode: 'cors' })
    expect(cross).not.toHaveBeenCalled()
    expect(post).not.toHaveBeenCalled()
  })
})
