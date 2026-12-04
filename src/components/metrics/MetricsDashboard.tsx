import { MetricCard } from '@/components/common/MetricCard'
import type { Tone } from '@/components/common/MetricCard'
import { formatPercent } from '@/utils/format'

export interface MetricsDashboardProps {
  baselineReachability: number | null
  recoveredReachability: number | null
  newlyReachedNames: string[]
  averageBaseline: number | null
  averageRecovered: number | null
  worstBaseline: number | null
  worstRecovered: number | null
  worstScenarioLabel: string
  stopReasonText: string
}

/** Tone for the recovered figure: amber when not applicable, green on gain, neutral otherwise. */
export function recoveryTone(baseline: number | null, recovered: number | null): Tone {
  if (baseline === null || recovered === null) return 'warn'
  return recovered > baseline ? 'good' : 'neutral'
}

/** Signed percentage-point difference, or null unless both values exist. */
export function formatDelta(baseline: number | null, recovered: number | null): string | null {
  if (baseline === null || recovered === null) return null
  const pp = (recovered - baseline) * 100
  const sign = pp > 0 ? '+' : ''
  return `${sign}${pp.toFixed(1)} percentage points`
}

/** Before/after comparison. Every value is supplied by the caller from the engine. */
export function MetricsDashboard(p: MetricsDashboardProps) {
  const delta = formatDelta(p.baselineReachability, p.recoveredReachability)
  const tone = recoveryTone(p.baselineReachability, p.recoveredReachability)
  const avgTone = recoveryTone(p.averageBaseline, p.averageRecovered)
  const worstTone = recoveryTone(p.worstBaseline, p.worstRecovered)

  return (
    <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="revival-summary">
      <h2 id="revival-summary" className="mb-3 text-lg font-semibold">Before and after</h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Baseline reachability" value={formatPercent(p.baselineReachability)} />
        <MetricCard
          label="Recovered reachability"
          value={formatPercent(p.recoveredReachability)}
          tone={tone}
          delta={delta ?? undefined}
        />
        <MetricCard
          label="Average resilience"
          value={`${formatPercent(p.averageBaseline)} → ${formatPercent(p.averageRecovered)}`}
          tone={avgTone}
        />
        <MetricCard
          label="Worst case"
          value={`${formatPercent(p.worstBaseline)} → ${formatPercent(p.worstRecovered)}`}
          tone={worstTone}
          hint={p.worstScenarioLabel ? `Worst scenario: ${p.worstScenarioLabel}` : undefined}
        />
      </dl>
      <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
        <div className="rounded-lg border border-line p-3">
          <p className="text-xs text-slate-400">Members newly reached</p>
          <p className="text-lg font-semibold tabular-nums text-slate-100">{p.newlyReachedNames.length}</p>
          <p className="text-slate-300">
            {p.newlyReachedNames.length === 0 ? 'None' : p.newlyReachedNames.join(', ')}
          </p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-xs text-slate-400">Status</p>
          <p className="text-slate-100">{p.stopReasonText}</p>
        </div>
      </div>
    </section>
  )
}
