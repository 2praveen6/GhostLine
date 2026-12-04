import { describe, expect, it } from 'vitest'
import tailwindConfig from '../../tailwind.config.js?raw'
import css from '../../src/index.css?raw'
import { blend, contrastRatio, hexToRgb, relativeLuminance } from '@/utils/contrast'
import type { RGB } from '@/utils/contrast'

/** Read a theme token hex from tailwind.config.js so the test follows the palette. */
const token = (name: string): RGB => {
  const m = new RegExp(`\\b${name}:\\s*'(#[0-9A-Fa-f]{6})'`).exec(tailwindConfig)
  if (!m) throw new Error(`token ${name} not found in tailwind.config.js`)
  return hexToRgb(m[1])
}

// Tailwind default palette values for the non-theme classes used in src/.
const slate = {
  100: hexToRgb('#F1F5F9'),
  200: hexToRgb('#E2E8F0'),
  300: hexToRgb('#CBD5E1'),
  400: hexToRgb('#94A3B8'),
  500: hexToRgb('#64748B'),
  700: hexToRgb('#334155'),
  800: hexToRgb('#1E293B'),
}
const gray700 = hexToRgb('#374151')
const black: RGB = [0, 0, 0]
const white: RGB = [255, 255, 255]

const midnight = token('midnight')
const surface = token('surface')
const surface2 = token('surface2')
const violet = token('violet')
const recover = token('recover')
const fail = token('fail')
const warn = token('warn')

type Kind = 'text' | 'large/ui'
interface Pair {
  name: string
  fg: RGB
  bg: RGB
  kind: Kind
}
const pair = (name: string, fg: RGB, bg: RGB, kind: Kind = 'text'): Pair => ({ name, fg, bg, kind })

const grounds: Array<[string, RGB]> = [
  ['midnight', midnight],
  ['surface', surface],
  ['surface2', surface2],
]

const pairs: Pair[] = []
// Body text colours on every page background.
for (const [gName, g] of grounds) {
  for (const n of [100, 200, 300, 400] as const) pairs.push(pair(`text-slate-${n} on ${gName}`, slate[n], g))
  pairs.push(pair(`text-violet on ${gName}`, violet, g))
  pairs.push(pair(`text-recover on ${gName}`, recover, g))
  pairs.push(pair(`text-fail on ${gName}`, fail, g))
  pairs.push(pair(`text-warn on ${gName}`, warn, g))
}
// Dark text on filled buttons / active states.
pairs.push(pair('text-midnight on bg-violet (btn, active nav, skip link)', midnight, violet))
pairs.push(pair('text-midnight on bg-fail (danger btn)', midnight, fail))
pairs.push(pair('text-midnight on bg-recover', midnight, recover))
pairs.push(pair('text-midnight on bg-warn', midnight, warn))
pairs.push(pair('active nav initials: midnight on midnight/20 over violet', midnight, blend(midnight, violet, 0.2)))
// Tinted badge / alert / toggle backgrounds (composited over surface and midnight).
const tint = (label: string, fg: RGB, a: number): void => {
  for (const [gName, g] of [['surface', surface], ['midnight', midnight]] as Array<[string, RGB]>) {
    pairs.push(pair(`${label} on ${a * 100}% tint over ${gName}`, fg, blend(fg, g, a)))
  }
}
tint('violet badge', violet, 0.1)
tint('recover badge', recover, 0.2)
tint('warn badge', warn, 0.2)
tint('fail badge / toggle-on', fail, 0.1)
tint('fail alert', fail, 0.1)
tint('warn alert', warn, 0.1)
pairs.push(pair('gray badge: slate-300 on slate-500/20 over surface', slate[300], blend(slate[500], surface, 0.2)))
// Graph node chips.
pairs.push(pair('node: slate-100 on slate-700', slate[100], slate[700]))
pairs.push(pair('node role chip: slate-100 on black/30 over slate-700', slate[100], blend(black, slate[700], 0.3)))
{
  // Unavailable node: whole element at opacity .8 (opacity-80) over midnight.
  const OPACITY = 0.8
  pairs.push(
    pair(
      'node unavailable: slate-300 on gray-700 at opacity .8',
      blend(slate[300], midnight, OPACITY),
      blend(gray700, midnight, OPACITY),
    ),
  )
}
pairs.push(pair('selected row: slate-100 on slate-800', slate[100], slate[800]))
pairs.push(pair('print view: black on white', black, white))
// Large text (text-2xl metric values) and non-text UI components, 3:1.
for (const [gName, g] of [['surface', surface]] as Array<[string, RGB]>) {
  pairs.push(pair(`metric value recover on ${gName}`, recover, g, 'large/ui'))
  pairs.push(pair(`metric value fail on ${gName}`, fail, g, 'large/ui'))
  pairs.push(pair(`metric value warn on ${gName}`, warn, g, 'large/ui'))
}
for (const [gName, g] of grounds) {
  pairs.push(pair(`focus ring violet on ${gName}`, violet, g, 'large/ui'))
}
pairs.push(pair('input border slate-500 on midnight', slate[500], midnight, 'large/ui'))
pairs.push(pair('node status ring recover on slate-700', recover, slate[700], 'large/ui'))
pairs.push(pair('node status ring fail on slate-700', fail, slate[700], 'large/ui'))

const MIN: Record<Kind, number> = { text: 4.5, 'large/ui': 3 }

describe('WCAG contrast', () => {
  it('relativeLuminance and contrastRatio match WCAG reference values', () => {
    expect(relativeLuminance(white)).toBeCloseTo(1, 5)
    expect(relativeLuminance(black)).toBeCloseTo(0, 5)
    expect(contrastRatio(white, black)).toBeCloseTo(21, 3)
    expect(contrastRatio(hexToRgb('#777777'), white)).toBeCloseTo(4.48, 2)
    expect(blend(white, black, 0.5)).toEqual([128, 128, 128])
  })

  it.each(pairs.map((p) => [p.name, p] as const))('%s meets its minimum ratio', (_n, p) => {
    const ratio = contrastRatio(p.fg, p.bg)
    expect(ratio, `${p.name} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(MIN[p.kind])
  })
})

describe('focus ring definition', () => {
  it('index.css defines a global :focus-visible outline of at least 2px in violet with an offset', () => {
    const rule = /:focus-visible[^{]*\{([^}]*)\}/.exec(css)
    expect(rule, ':focus-visible rule missing').not.toBeNull()
    const body = rule![1]
    const width = /outline:\s*(\d+)px\s+solid\s+(#[0-9A-Fa-f]{6})/.exec(body)
    expect(width).not.toBeNull()
    expect(Number(width![1])).toBeGreaterThanOrEqual(2)
    expect(hexToRgb(width![2])).toEqual([...violet])
    expect(body).toMatch(/outline-offset:\s*\d+px/)
  })
})
