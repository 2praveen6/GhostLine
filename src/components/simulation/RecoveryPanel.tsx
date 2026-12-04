import type { RecoveryPlan, RecoveryStep } from '@/types'
import { sectionClass, tdClass, thClass } from '@/components/common/styles'
import { Badge } from '@/components/common/Badge'
import { EmptyState } from '@/components/common/EmptyState'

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

/** One-line explanation built only from the step's own data. */
export function explainStep(step: RecoveryStep, labelOf: (id: string) => string): string {
  const noun = step.gain === 1 ? 'member' : 'members'
  const during = step.scenariosHelped.map(labelOf).join(', ')
  return `Restores contact to ${step.gain} ${noun}${during ? ` during ${during}` : ''}`
}

/** Prominent warnings when recovery cannot fully succeed. */
export function RecoveryCallouts({ plan }: { plan: RecoveryPlan }) {
  const impossible = plan.outcomes.filter((o) => o.unrecoverable.length > 0)
  const stalled = plan.stopReason === 'NO_CANDIDATES' || plan.stopReason === 'NO_IMPROVEMENT'
  if (impossible.length === 0 && !stalled) return null
  return (
    <div className="space-y-2" aria-label="Recovery warnings">
      {impossible.map((o) => (
        <div
          key={o.scenarioId}
          role="alert"
          className="rounded-lg border border-fail bg-fail/10 p-3 text-sm text-fail"
        >
          Recovery impossible for {o.unrecoverable.length}{' '}
          {o.unrecoverable.length === 1 ? 'member' : 'members'} in {o.label}: no permitted backup link
          reaches them.
        </div>
      ))}
      {stalled && (
        <div role="status" className="rounded-lg border border-warn bg-warn/10 p-3 text-sm text-warn">
          {STOP_REASON_TEXT[plan.stopReason]} Mark additional backup links in Network Builder.
        </div>
      )}
    </div>
  )
}

export function RecoveryPanel({ plan, nameOf }: RecoveryPanelProps) {
  const labelOf = (id: string): string =>
    plan.outcomes.find((o) => o.scenarioId === id)?.label ?? id

  return (
    <>
      <section className={sectionClass} aria-labelledby="recs-heading">
        <h2 id="recs-heading" className="mb-3 text-lg font-semibold">Recommendations</h2>
        {plan.steps.length === 0 ? (
          <EmptyState title="No recommendations" text={STOP_REASON_TEXT[plan.stopReason]} />
        ) : (
          <ol className="space-y-3">
            {plan.steps.map((s, i) => {
              const newly = [...new Set(Object.values(s.newlyReachedByScenario).flat())].map(nameOf)
              return (
                <li key={s.connectionId} className="rounded-lg border border-line bg-midnight p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-bold text-violet tabular-nums">#{i + 1}</span>
                    <p className="font-semibold text-slate-100">
                      {nameOf(s.from)} → {nameOf(s.to)}
                    </p>
                    <Badge color="blue">{s.channel}</Badge>
                    <Badge color="green">+{s.gain} members</Badge>
                  </div>
                  <p className="mt-1 text-slate-200">{explainStep(s, labelOf)}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Helps {s.scenariosHelped.length}{' '}
                    {s.scenariosHelped.length === 1 ? 'scenario' : 'scenarios'}. Newly reached:{' '}
                    {newly.length === 0 ? 'none' : newly.join(', ')}
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-slate-300">
                    {s.scenariosHelped.map((id) => (
                      <li key={id}>
                        {labelOf(id)}: {(s.newlyReachedByScenario[id] ?? []).map(nameOf).join(', ')}
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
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
        <details>
          <summary id="rejected-heading" className="cursor-pointer text-lg font-semibold">
            Rejected candidates ({plan.rejected.length})
          </summary>
          {plan.rejected.length === 0 ? (
            <p className="mt-2 text-sm text-slate-300">None</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <caption className="sr-only">Backup links that were rejected and why</caption>
              <thead>
                <tr>
                  <th scope="col" className={thClass}>Connection</th>
                  <th scope="col" className={thClass}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {plan.rejected.map((r, i) => (
                  <tr key={`${r.connectionId}-${i}`} className="border-t border-line">
                    <td className={tdClass}>{r.connectionId}</td>
                    <td className={tdClass}>{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </details>
      </section>
    </>
  )
}
