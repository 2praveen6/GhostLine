export interface PrecacheList {
  version: string
  files: string[]
}

/** Files that must always be precached for offline start. */
export const REQUIRED_SHELL_FILES = ['/index.html', '/manifest.webmanifest', '/icons/favicon.svg'] as const

/** FNV-1a 32-bit hash, returned as 8-char hex. */
export function fnv1a(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function normalise(name: string): string {
  return '/' + name.replace(/^\.?\/+/, '')
}

export function buildPrecacheList(fileNames: string[], shellContent: readonly string[] = []): PrecacheList {
  const files = Array.from(new Set([...fileNames, ...REQUIRED_SHELL_FILES].map(normalise))).sort()
  return { version: fnv1a(JSON.stringify([files, shellContent])), files }
}
