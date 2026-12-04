import { useEffect, useMemo, useRef, useState } from 'react'
import type { DrillReport, DrillStep } from '@/types'
import { DRILL_STEPS, checkDiagnosis } from '@/engine/drills'
import { useDrillReport, useDrillStore } from '@/store/drillStore'
import { btnClass, btnSecondaryClass, inputClass, sectionClass, tdClass, thClass } from '@/components/common/styles'
import { formatPercent } from '@/utils/format'

const STEP_LABEL: Record<DrillStep, string> = {
  brief: 'Brief',
  failure: 'Failure',
  diagnose: 'Diagnose',
  revive: 'Revive',
  debrief: 'Debrief',
}

const STOP_TEXT: Record<DrillReport['revive']['stopReason'], string> = {
  BUDGET_EXHAUSTED: 'The backup link budget was used up.',
  NO_IMPROVEMENT: 'No remaining permitted backup link reaches more members.',
  NO_CANDIDATES: 'No permitted backup link can be used in this failure.',
  ZERO_BUDGET: 'The budget is zero, so no backup links were chosen.',
  NO_SCENARIOS: 'No failure scenario was available.',
}

const names = (list: Array<{ name: string }>): string =>
  list.length === 0 ? 'none' : list.map((m) => m.name).join(', ')

function BriefStep({ r }: { r: DrillReport }) {
  return (
    <div className="space-y-2 text-sm">
      <p>{r.intro}</p>
      <p>Scenario: {r.scenarioName}</p>
      <p>Coordinators: {r.brief.coordinatorCount}</p>
      <p>Members to reach: {r.brief.eligibleCount}</p>
      <p>Baseline reachability: {formatPercent(r.brief.baselineReachability)}</p>
      <p>Communication depth: {r.brief.baselineDepth ?? 'N/A'}</p>
    </div>
  )
}

function FailureStep({ r }: { r: DrillReport }) {
  return (
    <div className="space-y-2 text-sm">
      <p>{r.failureDescription}</p>
      {r.failureNote && <p className="text-warn">{r.failureNote}</p>}
      <p>Unavailable members: {names(r.failureDetail.unavailable)}</p>
      <p>
        Failed channels:{' '}
        {r.failureDetail.failedChannels.length === 0 ? 'none' : r.failureDetail.failedChannels.join(', ')}
      </p>
    </div>
  )
}

function DiagnoseStep({ r }: { r: DrillReport }) {
  const guess = useDrillStore((s) => s.guess)
  const toggle = useDrillStore((s) => s.toggleGuess)
  const [checked, setChecked] = useState(false)
  const nameOf = useMemo(() => new Map(r.network.people.map((p) => [p.id, p.name])), [r.network])
  const result = checked ? checkDiagnosis(r, guess) : null
  const list = (ids: string[]): string => (ids.length === 0 ? 'none' : ids.map((id) => nameOf.get(id) ?? id).join(', '))
  const failedIds = new Set(r.failures.unavailablePersonIds)
  const members = r.network.people.filter((p) => p.role !== 'coordinator' && !failedIds.has(p.id))

  return (
    <div className="space-y-3 text-sm">
      <fieldset>
        <legend className="mb-1 font-semibold">Which members lose contact?</legend>
        <div className="grid max-h-48 gap-1 overflow-auto sm:grid-cols-2 md:grid-cols-3">
          {members.map((p) => (
            <label key={p.id} className="flex items-center gap-2">
              <input type="checkbox" checked={guess.includes(p.id)} onChange={() => toggle(p.id)} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className={btnClass} onClick={() => setChecked(true)}>
        Check
      </button>
      {result && (
        <div role="status" className="space-y-1">
          <p>Correct: {list(result.correct)}</p>
          <p>Missed: {list(result.missed)}</p>
          <p>Wrong: {list(result.wrong)}</p>
        </div>
      )}
      <div className="space-y-1 border-t border-slate-700 pt-2">
        <h3 className="font-semibold">Engine diagnosis</h3>
        <p>Members who lose contact: {names(r.diagnosis.lostMembers)}</p>
        <p>Isolated after failure: {names(r.diagnosis.isolated)}</p>
        <p>Reachability after failure: {formatPercent(r.diagnosis.reachabilityAfter)}</p>
        <p>
          Communication depth: {r.diagnosis.depthBefore ?? 'N/A'} → {r.diagnosis.depthAfter ?? 'N/A'}
        </p>
        <p>Most critical members under this failure:</p>
        <ul className="list-disc pl-5">
          {r.diagnosis.topCritical.map((m) => (
            <li key={m.personId}>
              {m.name}: {m.newlyIsolated} more members isolated if lost
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ReviveStep({ r }: { r: DrillReport }) {
  const budget = useDrillStore((s) => s.budget)
  const setBudget = useDrillStore((s) => s.setBudget)
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-2">
        <label htmlFor="drill-budget">Backup link budget</label>
        <input
          id="drill-budget"
          type="number"
          min={0}
          max={10}
          value={budget}
          onChange={(e) => setBudget(Number(e.target.value))}
          className={`${inputClass} w-20`}
        />
      </div>
      {r.revive.steps.length === 0 ? (
        <p>No backup links recommended. {STOP_TEXT[r.revive.stopReason]}</p>
      ) : (
        <ol className="list-decimal space-y-1 pl-5">
          {r.revive.steps.map((s) => (
            <li key={s.connectionId}>
              Enable {s.channel} backup {s.fromName} → {s.toName} (+{s.gain}). Newly reached:{' '}
              {names(s.newlyReached)}.
            </li>
          ))}
        </ol>
      )}
      <p>Recovered reachability: {formatPercent(r.revive.recoveredReachability)}</p>
      <div>
        <p>Unrecoverable members: {names(r.revive.unrecoverable)}</p>
        {r.revive.unrecoverable.length > 0 && (
          <p className="text-slate-400">No permitted backup link can reach these members.</p>
        )}
      </div>
    </div>
  )
}

function DebriefStep({ r }: { r: DrillReport }) {
  const rows: Array<[string, number | null]> = [
    ['Baseline', r.debrief.baseline],
    ['After failure', r.debrief.afterFailure],
    ['After recovery', r.debrief.recovered],
  ]
  return (
    <div className="space-y-3 text-sm">
      <table className="w-full max-w-md">
        <caption className="sr-only">Reachability by stage</caption>
        <thead>
          <tr>
            <th scope="col" className={thClass}>Stage</th>
            <th scope="col" className={thClass}>Reachability</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, v]) => (
            <tr key={label}>
              <th scope="row" className={`${tdClass} text-left font-normal`}>{label}</th>
              <td className={tdClass}>{formatPercent(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Members restored: {names(r.debrief.membersRestored)}</p>
      <p>Members still unreached: {names(r.debrief.membersStillUnreached)}</p>
      <p className="text-warn">Simulation only. Not a guarantee of real-world delivery.</p>
    </div>
  )
}

export function DrillPanel() {
  const report = useDrillReport()
  const step = useDrillStore((s) => s.step)
  const next = useDrillStore((s) => s.next)
  const back = useDrillStore((s) => s.back)
  const restart = useDrillStore((s) => s.restart)
  const exit = useDrillStore((s) => s.exit)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [step])

  if (!report) return null
  const id = DRILL_STEPS[step]
  const body: Record<DrillStep, JSX.Element> = {
    brief: <BriefStep r={report} />,
    failure: <FailureStep r={report} />,
    diagnose: <DiagnoseStep r={report} />,
    revive: <ReviveStep r={report} />,
    debrief: <DebriefStep r={report} />,
  }

  return (
    <section className={`${sectionClass} space-y-4`} aria-label={`Drill: ${report.title}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{report.title}</h2>
        <p className="text-xs text-slate-400">{report.scenarioName}</p>
      </div>
      <ol aria-label="Drill steps" className="flex flex-wrap gap-2 text-xs">
        {DRILL_STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? 'step' : undefined}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 ${
              i === step
                ? 'border-violet bg-violet text-midnight'
                : i < step
                  ? 'border-recover/50 bg-midnight text-recover'
                  : 'border-line bg-midnight text-slate-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                i === step ? 'bg-midnight text-violet' : 'bg-surface2'
              }`}
            >
              {i < step ? '✓' : i + 1}
            </span>
            {STEP_LABEL[s]}
          </li>
        ))}
      </ol>
      <h3 ref={headingRef} tabIndex={-1} className="text-base font-semibold focus:outline-none">
        Step {step + 1} of {DRILL_STEPS.length}: {STEP_LABEL[id]}
      </h3>
      {body[id]}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${btnSecondaryClass} disabled:opacity-40`}
          disabled={step === 0}
          onClick={back}
        >
          Back
        </button>
        <button
          type="button"
          className={`${btnClass} disabled:opacity-40`}
          disabled={step === DRILL_STEPS.length - 1}
          onClick={next}
        >
          Next
        </button>
        <button type="button" className={btnSecondaryClass} onClick={restart}>
          Restart
        </button>
        <button type="button" className={btnSecondaryClass} onClick={exit}>
          Exit
        </button>
      </div>
    </section>
  )
}
