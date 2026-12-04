import type { Tone } from './MetricCard'

const dotClass: Record<Tone, string> = {
  neutral: 'bg-slate-400',
  good: 'bg-recover',
  bad: 'bg-fail',
  warn: 'bg-warn',
}

/** Legend item: colored dot plus text label (color is never the only signal). */
export function StatusDot({ tone = 'neutral', label }: { tone?: Tone; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
      <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${dotClass[tone]}`} />
      {label}
    </span>
  )
}
