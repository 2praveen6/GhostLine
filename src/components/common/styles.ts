export const CHANNELS = ['Phone', 'SMS', 'Email', 'Radio'] as const

const focus =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090E19]'

export const inputClass = `rounded border border-slate-600 bg-[#090E19] px-2 py-1 text-sm text-slate-100 ${focus}`
export const btnClass = `rounded bg-[#A78BFA] px-3 py-1 text-sm font-medium text-[#090E19] hover:bg-violet-300 ${focus}`
export const btnDangerClass = `rounded border border-[#F87171] px-2 py-1 text-xs text-[#F87171] hover:bg-[#F87171]/10 ${focus}`
export const btnToggleClass = (on: boolean): string =>
  `rounded border px-2 py-1 text-xs ${focus} ${
    on ? 'border-[#F87171] bg-[#F87171]/20 text-[#F87171]' : 'border-slate-600 text-slate-200 hover:bg-slate-700'
  }`
export const sectionClass = 'rounded-lg border border-slate-700 bg-[#151D30] p-4'
export const thClass = 'px-2 py-1 text-left font-semibold text-slate-300'
export const tdClass = 'px-2 py-1 align-middle'
