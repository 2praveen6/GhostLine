import type { RecoveryPlan } from '@/types'
import { sectionClass, tdClass, thClass } from '@/components/common/styles'

export const STOP_REASON_TEXT: Record<RecoveryPlan['stopReason'], string> = {
  BUDGET_EXHAUSTED: 'Stopped: the link budget was used up.',
  NO_IMPROVEMENT: 'Stopped: no remaining permitted backup link improves reachability.',
  NO_CANDIDATES: 'No permitted backup links are available for the selected scenarios.',
  ZERO_BUDGET: 'The link budget is zero, so no links were recommended.',
  NO_SCENARIOS: 'No scenario is selected.',
}

interface RecoveryPanelProps {
  plan: RecoveryPlan
  nameOf: (id: string) => string
}

export function RecoveryPanel({ plan, nameOf }: RecoveryPanelProps) {
  const labelOf = (id: string): string =>
    plan.outcomes.find((o) => o.scenarioId === id)?.label ?? id

  return (
    <>
      <section className={sectionClass} aria-labelledby="recs-heading">
        <h2 id="recs-heading" className="mb-3 text-lg font-semibold">Recommendations</h2>
        {plan.steps.length === 0 ? (
          <p className="text-sm text-slate-300">{STOP_REASON_TEXT[plan.stopReason]}</p>
        ) : (
          <ol className="space-y-3">
            {plan.steps.map((s) => (
              <li key={s.connectionId} className="rounded border border-slate-700 p-2 text-sm">
                <p className="font-semibold text-[#34D399]">
                  {nameOf(s.from)} → {nameOf(s.to)} ({s.channel})
                </p>
                <p>
                  +{s.gain} members across {s.scenariosHelped.length} scenarios
                </p>
                <ul className="mt-1 list-disc pl-5 text-slate-300">
                  {s.scenariosHelped.map((id) => (
                    <li key={id}>
                      {labelOf(id)}: {(s.newlyReachedByScenario[id] ?? []).map(nameOf).join(', ')}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={sectionClass} aria-labelledby="unrec-heading">
        <h2 id="unrec-heading" className="mb-3 text-lg font-semibold">Unrecoverable members</h2>
        {plan.outcomes.length === 0 ? (
          <p className="text-sm text-slate-300">No scenario is selected.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {plan.outcomes.map((o) => (
              <li key={o.scenarioId}>
                <span className="font-semibold">{o.label}: </span>
                {o.unrecoverable.length === 0 ? (
                  'None'
                ) : (
                  <>
                    {o.unrecoverable.map(nameOf).join(', ')}.{' '}
                    <span className="text-slate-400">
                      No permitted backup link can reach these members in this scenario.
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={sectionClass} aria-labelledby="rejected-heading">
        <h2 id="rejected-heading" className="mb-3 text-lg font-semibold">Rejected candidates</h2>
        {plan.rejected.length === 0 ? (
          <p className="text-sm text-slate-300">None</p>
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">Backup links that were rejected and why</caption>
            <thead>
              <tr>
                <th scope="col" className={thClass}>Connection</th>
                <th scope="col" className={thClass}>Reason</th>
              </tr>
            </thead>
            <tbody>
              {plan.rejected.map((r, i) => (
                <tr key={`${r.connectionId}-${i}`} className="border-t border-slate-700">
                  <td className={tdClass}>{r.connectionId}</td>
                  <td className={tdClass}>{r.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
