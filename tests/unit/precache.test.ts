import { describe, it, expect } from 'vitest'
import { buildPrecacheList } from '@/pwa/precache'

describe('buildPrecacheList', () => {
  it('dedupes, sorts and normalises paths', () => {
    const { files } = buildPrecacheList(['assets/b.js', '/assets/a.js', './assets/b.js'])
    expect(files).toEqual([
      '/assets/a.js',
      '/assets/b.js',
      '/icons/favicon.svg',
      '/index.html',
      '/manifest.webmanifest',
    ])
  })

  it('always includes the shell files, even for empty input', () => {
    const { files } = buildPrecacheList([])
    expect(files).toContain('/index.html')
    expect(files).toContain('/manifest.webmanifest')
    expect(files).toContain('/icons/favicon.svg')
  })

  it('version is order-independent and changes with content', () => {
    const a = buildPrecacheList(['a.js', 'b.js'])
    const b = buildPrecacheList(['b.js', 'a.js', 'a.js'])
    const c = buildPrecacheList(['a.js', 'c.js'])
    expect(a.version).toBe(b.version)
    expect(a.version).not.toBe(c.version)
    expect(a.version).toMatch(/^[0-9a-f]{8}$/)
  })

  it('changes the version when fixed-path shell files change', () => {
    expect(buildPrecacheList(['assets/app.js'], ['old shell']).version)
      .not.toBe(buildPrecacheList(['assets/app.js'], ['new shell']).version)
  })
})
