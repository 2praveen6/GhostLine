import {
  useNetworkStore,
  useRecoveryPlan,
  useRevivalView,
  useScenarioOptions,
} from '@/store/networkStore'
import { btnClass, inputClass, sectionClass } from '@/components/common/styles'
import { NetworkGraph } from '@/components/graph/NetworkGraph'
import { RecoveryPanel, STOP_REASON_TEXT } from '@/components/simulation/RecoveryPanel'

const pct = (v: number | null): string => (v === null ? 'N/A' : `${(v * 100).toFixed(1)}%`)

export function RevivalEnginePage() {
  const original = useNetworkStore((s) => s.original)
  const budget = useNetworkStore((s) => s.backupBudget)
  const setBudget = useNetworkStore((s) => s.setBackupBudget)
  const keys = useNetworkStore((s) => s.selectedScenarioKeys)
  const toggleKey = useNetworkStore((s) => s.toggleScenarioKey)
  const history = useNetworkStore((s) => s.revivalHistory)
  const base = useNetworkStore((s) => s.revivalBase)
  const apply = useNetworkStore((s) => s.applyRecommendations)
  const undo = useNetworkStore((s) => s.undoRevival)
  const reset = useNetworkStore((s) => s.resetRevival)
  const options = useScenarioOptions()
  const plan = useRecoveryPlan()
  const view = useRevivalView(plan)

  const nameOf = (id: string): string => original.people.find((p) => p.id === id)?.name ?? id
  const first = plan.outcomes[0]
  const newlyReached = plan.outcomes.reduce((a, o) => a + (o.recoveredReached - o.baselineReached), 0)
  const worstLabel = plan.recovered.worstScenarioId
    ? plan.outcomes.find((o) => o.scenarioId === plan.recovered.worstScenarioId)?.label ?? ''
    : ''
  const recommendedIds = plan.steps.map((s) => s.connectionId)

  const cards: Array<[string, string]> = [
    ['Baseline reachability', first ? pct(first.baselineReachability) : 'N/A'],
    ['Recovered reachability', first ? pct(first.recoveredReachability) : 'N/A'],
    ['Average resilience', `${pct(plan.baseline.average)} → ${pct(plan.recovered.average)}`],
    [
      `Worst case${worstLabel ? ` (${worstLabel})` : ''}`,
      `${pct(plan.baseline.worst)} → ${pct(plan.recovered.worst)}`,
    ],
    ['Members newly reached (all scenarios)', String(newlyReached)],
    ['Status', STOP_REASON_TEXT[plan.stopReason]],
  ]

  const summary = (r: { reachedCount: number; eligibleCount: number }): string =>
    `${r.reachedCount} of ${r.eligibleCount} members reached`

  const channelOptions = options.filter((o) => o.id === 'current' || o.id.startsWith('channel:'))
  const personOptions = options.filter((o) => o.id.startsWith('person:'))
  const checkbox = (id: string, label: string) => (
    <label key={id} className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={keys.includes(id)} onChange={() => toggleKey(id)} />
      {label}
    </label>
  )

  return (
    <div className="space-y-6">
      <p className="text-sm text-[#FBBF24]">
        Simulation only. Recommendations use only backup links you marked as permitted. Not a
        guarantee of real-world delivery.
      </p>

      <section className={sectionClass} aria-labelledby="revival-controls">
        <h2 id="revival-controls" className="mb-3 text-lg font-semibold">Controls</h2>
        <div className="mb-4 flex items-center gap-2">
          <label htmlFor="budget" className="text-sm">Backup link budget</label>
          <button type="button" className={btnClass} aria-label="Decrease budget" onClick={() => setBudget(budget - 1)}>
            −
          </button>
          <input
            id="budget"
            type="number"
            min={0}
            max={500}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className={`${inputClass} w-20`}
          />
          <button type="button" className={btnClass} aria-label="Increase budget" onClick={() => setBudget(budget + 1)}>
            +
          </button>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-slate-300">Failure scenarios</legend>
          <div className="mb-2 grid gap-1 sm:grid-cols-2 md:grid-cols-3">
            {channelOptions.map((o) => checkbox(o.id, o.label))}
          </div>
          <div className="grid max-h-40 gap-1 overflow-auto sm:grid-cols-2 md:grid-cols-3">
            {personOptions.map((o) => checkbox(o.id, o.label))}
          </div>
        </fieldset>
      </section>

      <section className={sectionClass} aria-labelledby="revival-summary">
        <h2 id="revival-summary" className="mb-3 text-lg font-semibold">Summary</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {cards.map(([label, value]) => (
            <div key={label} className="rounded border border-slate-700 p-2">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="text-lg font-semibold text-[#34D399]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={sectionClass} aria-labelledby="revival-graphs">
        <h2 id="revival-graphs" className="mb-1 text-lg font-semibold">Network comparison</h2>
        <p className="mb-3 text-xs text-slate-400">
          Scenario shown: {view.label ?? 'none selected'}
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-1 text-sm font-semibold">Original</h3>
            <NetworkGraph
              network={original}
              failures={view.failures}
              failedConnectionIds={view.failedConnectionIds}
              activeBackupIds={[]}
              highlightedConnectionIds={[]}
              isolatedIds={view.baseline.isolated}
              ariaLabel="Original network graph"
            />
            <p className="mt-1 text-sm">{summary(view.baseline)}</p>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">Recovered</h3>
            <NetworkGraph
              network={original}
              failures={view.failures}
              failedConnectionIds={view.failedConnectionIds}
              activeBackupIds={view.activeBackupIds}
              highlightedConnectionIds={recommendedIds}
              isolatedIds={view.recovered.isolated}
              ariaLabel="Recovered network graph"
            />
            <p className="mt-1 text-sm">{summary(view.recovered)}</p>
          </div>
        </div>
      </section>

      <div className="flex gap-2">
        <button
          type="button"
          className={`${btnClass} disabled:opacity-40`}
          disabled={plan.steps.length === 0}
          onClick={() => apply(recommendedIds)}
        >
          Apply recommendations
        </button>
        <button type="button" className={`${btnClass} disabled:opacity-40`} disabled={history.length === 0} onClick={undo}>
          Undo
        </button>
        <button type="button" className={`${btnClass} disabled:opacity-40`} disabled={base === null} onClick={reset}>
          Reset
        </button>
      </div>

      <RecoveryPanel plan={plan} nameOf={nameOf} />
    </div>
  )
}
