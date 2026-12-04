import {
  useNetworkStore,
  useRecoveryPlan,
  useRevivalView,
  useScenarioOptions,
} from '@/store/networkStore'
import { btnSecondaryClass, inputClass, sectionClass } from '@/components/common/styles'
import { Button } from '@/components/common/Button'
import { Tooltip } from '@/components/common/Tooltip'
import { NetworkGraph } from '@/components/graph/NetworkGraph'
import { MetricsDashboard } from '@/components/metrics/MetricsDashboard'
import { RecoveryCallouts, RecoveryPanel } from '@/components/simulation/RecoveryPanel'
import { STOP_REASON_TEXT } from '@/components/simulation/recoveryText'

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
  const newlyReachedNames = [
    ...new Set(plan.steps.flatMap((s) => Object.values(s.newlyReachedByScenario).flat())),
  ].map(nameOf)
  const worstLabel = plan.recovered.worstScenarioId
    ? plan.outcomes.find((o) => o.scenarioId === plan.recovered.worstScenarioId)?.label ?? ''
    : ''
  const recommendedIds = plan.steps.map((s) => s.connectionId)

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
      <p className="text-sm text-warn">
        Simulation only. Recommendations use only backup links you marked as permitted. Not a
        guarantee of real-world delivery.
      </p>

      <MetricsDashboard
        baselineReachability={first ? first.baselineReachability : null}
        recoveredReachability={first ? first.recoveredReachability : null}
        newlyReachedNames={newlyReachedNames}
        averageBaseline={plan.baseline.average}
        averageRecovered={plan.recovered.average}
        worstBaseline={plan.baseline.worst}
        worstRecovered={plan.recovered.worst}
        worstScenarioLabel={worstLabel}
        stopReasonText={STOP_REASON_TEXT[plan.stopReason]}
      />

      <div className="flex flex-wrap gap-2">
        <Tooltip
          text={
            plan.steps.length === 0
              ? 'Disabled: there are no recommended links to apply.'
              : 'Activate the recommended backup links. You can undo this.'
          }
        >
          <Button
            variant="primary"
            disabled={plan.steps.length === 0}
            onClick={() => apply(recommendedIds)}
          >
            Apply recommendations
          </Button>
        </Tooltip>
        <Tooltip
          text={
            history.length === 0
              ? 'Disabled: nothing has been applied yet.'
              : 'Revert the most recent application.'
          }
        >
          <Button variant="secondary" disabled={history.length === 0} onClick={undo}>
            Undo
          </Button>
        </Tooltip>
        <Tooltip
          text={
            base === null
              ? 'Disabled: no recommendations have been applied.'
              : 'Return to the network from before any recommendation was applied.'
          }
        >
          <Button variant="ghost" disabled={base === null} onClick={reset}>
            Reset
          </Button>
        </Tooltip>
      </div>

      <section className={sectionClass} aria-labelledby="revival-controls">
        <h2 id="revival-controls" className="mb-3 text-lg font-semibold">Controls</h2>
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <label htmlFor="budget" className="text-sm font-medium">Backup link budget</label>
            <button
              type="button"
              className={btnSecondaryClass}
              aria-label="Decrease budget"
              onClick={() => setBudget(budget - 1)}
            >
              −
            </button>
            <input
              id="budget"
              type="number"
              min={0}
              max={500}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className={`${inputClass} w-20 text-center`}
              aria-describedby="budget-hint"
            />
            <button
              type="button"
              className={btnSecondaryClass}
              aria-label="Increase budget"
              onClick={() => setBudget(budget + 1)}
            >
              +
            </button>
          </div>
          <p id="budget-hint" className="mt-1 text-xs text-slate-400">
            The most backup links the plan may recommend (0 to 500).
          </p>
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

      <RecoveryCallouts plan={plan} />

      <section className={sectionClass} aria-labelledby="revival-graphs">
        <h2 id="revival-graphs" className="mb-1 text-lg font-semibold">Network comparison</h2>
        <p className="mb-3 text-xs text-slate-400">
          Scenario shown: {view.label ?? 'none selected'}
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
              showSummary={false}
              showLegend={false}
            />
            <p className="mt-1 text-sm">{summary(view.baseline)}</p>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">With recommended backups</h3>
            <NetworkGraph
              network={original}
              failures={view.failures}
              failedConnectionIds={view.failedConnectionIds}
              activeBackupIds={view.activeBackupIds}
              highlightedConnectionIds={recommendedIds}
              isolatedIds={view.recovered.isolated}
              ariaLabel="Recovered network graph"
              showSummary={false}
            />
            <p className="mt-1 text-sm">{summary(view.recovered)}</p>
          </div>
        </div>
      </section>

      <RecoveryPanel plan={plan} nameOf={nameOf} />
    </div>
  )
}
