export type Tone = 'neutral' | 'good' | 'bad' | 'warn'

const toneClass: Record<Tone, string> = {
  neutral: 'text-slate-100',
  good: 'text-recover',
  bad: 'text-fail',
  warn: 'text-warn',
}

interface MetricCardProps {
  label: string
  value: string
  tone?: Tone
  delta?: string
  hint?: string
}

/** Displays a value supplied by the caller. Never invents numbers. */
export function MetricCard({ label, value, tone = 'neutral', delta, hint }: MetricCardProps) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className={`text-2xl font-semibold tabular-nums ${toneClass[tone]}`}>{value}</dd>
      {delta && <p className="text-xs text-slate-300 tabular-nums">{delta}</p>}
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  )
}
