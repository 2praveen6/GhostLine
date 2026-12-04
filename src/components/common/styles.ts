export const CHANNELS = ['Phone', 'SMS', 'Email', 'Radio'] as const

export const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2 focus-visible:ring-offset-midnight'

const focus = focusRing

export const inputClass = `rounded-lg border border-slate-500 bg-midnight px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-400 ${focus}`
export const btnClass = `rounded-lg bg-violet px-3 py-1.5 text-sm font-medium text-midnight transition-colors hover:bg-violet-300 ${focus}`
export const btnSecondaryClass = `rounded-lg border border-line bg-surface2 px-3 py-1.5 text-sm font-medium text-slate-100 transition-colors hover:bg-line ${focus}`
export const btnDangerClass = `rounded-lg border border-fail px-3 py-1.5 text-xs text-fail transition-colors hover:bg-fail/10 ${focus}`
export const btnToggleClass = (on: boolean): string =>
  `rounded-lg border px-3 py-1.5 text-xs transition-colors ${focus} ${
    on ? 'border-fail bg-fail/10 text-fail' : 'border-line text-slate-200 hover:bg-surface2'
  }`
export const sectionClass = 'rounded-lg border border-line bg-surface p-4'
export const thClass = 'px-2 py-1.5 text-left font-semibold text-slate-300'
export const tdClass = 'px-2 py-1.5 align-middle'
