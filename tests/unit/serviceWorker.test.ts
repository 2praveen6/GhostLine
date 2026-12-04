import { describe, it, expect, vi } from 'vitest'
import code from '../../src/pwa/sw.js?raw'

const ORIGIN = 'https://app.test'
const FILES = ['/index.html', '/assets/app.js', '/manifest.webmanifest']

type Handler = (event: any) => void

function makeCaches(initial: string[] = [], canPrecache = () => true) {
  const store = new Map<string, Map<string, unknown>>(initial.map((n) => [n, new Map()]))
  const key = (r: unknown) => (typeof r === 'string' ? new URL(r, ORIGIN).pathname : new URL((r as Request).url).pathname)
  const addAll = vi.fn(async (name: string, requests: Request[]) => {
    if (!canPrecache()) throw new TypeError('Precache failed')
    const cache = store.get(name)!
    for (const request of requests) cache.set(key(request), { body: 'precached ' + key(request) })
  })
  return {
    store,
    addAll,
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map())
      const c = store.get(name)!
      return {
        addAll: async (requests: Request[]) => addAll(name, requests),
        match: async (r: unknown) => c.get(key(r)),
        put: async (r: unknown, res: unknown) => void c.set(key(r), res),
      }
    },
    keys: async () => [...store.keys()],
    delete: async (n: string) => store.delete(n),
  }
}

function setup(opts: {
  caches?: ReturnType<typeof makeCaches>
  version?: string
  fetchImpl?: (...a: any[]) => Promise<any>
} = {}) {
  const handlers: Record<string, Handler> = {}
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (t: string, h: Handler) => void (handlers[t] = h),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  }
  const caches = opts.caches ?? makeCaches()
  const fetchMock = vi.fn(
    opts.fetchImpl ?? (async () => ({ ok: true, type: 'basic', clone() { return this } }))
  )
  const manifest = { version: opts.version ?? 'v2', files: FILES }
  new Function('self', 'caches', 'fetch', 'PRECACHE', code)(self, caches, fetchMock, manifest)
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
  it('install precaches every file and waits for the browser to activate the update', async () => {
    const t = setup({ caches: makeCaches(['ghostline-shell-old', 'ghostline-build-v1']) })
    await t.run('install')
    const cache = t.caches.store.get('ghostline-build-v2')!
    expect([...cache.keys()].sort()).toEqual([...FILES].sort())
    expect(t.caches.addAll.mock.calls[0][1].map((request) => request.cache)).toEqual(FILES.map(() => 'reload'))
    expect(await t.caches.keys()).toEqual(['ghostline-shell-old', 'ghostline-build-v1', 'ghostline-build-v2'])
    expect(t.self.skipWaiting).not.toHaveBeenCalled()
    expect(t.self.clients.claim).not.toHaveBeenCalled()
  })

  it('rejects an incomplete update and the previous version still serves its own offline shell', async () => {
    let online = true
    const caches = makeCaches([], () => online)
    const old = setup({ caches, version: 'v1' })
    await old.run('install')
    await old.run('activate')
    online = false

    const update = setup({ caches })
    await expect(update.run('install')).rejects.toThrow('Precache failed')
    expect(update.self.skipWaiting).not.toHaveBeenCalled()

    const restarted = setup({
      caches,
      version: 'v1',
      fetchImpl: async () => { throw new TypeError('offline') },
    })
    const navigation = restarted.fetchEvent({ method: 'GET', url: ORIGIN + '/', mode: 'navigate' })
    expect(await navigation.mock.calls[0][0]).toEqual({ body: 'precached /index.html' })
  })

  it('activate deletes previous and legacy GhostLine caches and leaves unrelated caches alone', async () => {
    const t = setup({ caches: makeCaches(['ghostline-shell-old', 'ghostline-build-v1', 'other-cache']) })
    await t.run('install')
    await t.run('activate')
    expect([...t.caches.store.keys()].sort()).toEqual(['ghostline-build-v2', 'other-cache'])
    expect(t.self.clients.claim).toHaveBeenCalled()
  })

  it('serves cached index.html for navigations while offline', async () => {
    let offline = false
    const t = setup({
      fetchImpl: async () => {
        if (offline) throw new TypeError('offline')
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
