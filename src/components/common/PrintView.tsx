import type { ReactNode } from 'react'
import type { SignalKit } from '@/types'
import { formatPercent } from '@/utils/format'

const th = 'border border-slate-400 px-2 py-1 text-left font-semibold'
const td = 'border border-slate-400 px-2 py-1 align-top'

function Section({ title, children, pageBreak = false }: { title: string; children: ReactNode; pageBreak?: boolean }) {
  return (
    <section className={`print-section mt-6${pageBreak ? ' print-break' : ''}`} style={{ breakInside: 'avoid' }}>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function PrintView({ kit }: { kit: SignalKit }) {
  const r = kit.resilience
  const depths = [...new Set(kit.routes.map((x) => x.depth))].sort((a, b) => a - b)
  return (
    <article className="print-view mx-auto max-w-4xl rounded-lg bg-white p-8 text-black shadow-lg ring-1 ring-line">
      <header>
        <h1 className="text-2xl font-bold">{kit.title} – Last Signal Kit</h1>
        <p className="text-sm">Generated: {new Date(kit.generatedAt).toLocaleString()}</p>
        <p className="mt-1 border border-black p-2 text-sm font-semibold">
          Simulation only. No real alerts are sent.
        </p>
      </header>

      <Section title="Coordinators">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {kit.coordinators.length === 0 && (
              <tr>
                <td className={td} colSpan={2}>No coordinators defined.</td>
              </tr>
            )}
            {kit.coordinators.map((c) => (
              <tr key={c.id} style={{ breakInside: 'avoid' }}>
                <td className={td}>{c.name}</td>
                <td className={td}>{c.available ? 'Available' : 'Unavailable'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Call-out routes">
        {depths.length === 0 && <p className="text-sm">No members are reached from the coordinators.</p>}
        {depths.map((d) => (
          <div key={d} className="mb-3" style={{ breakInside: 'avoid' }}>
            <h3 className="mb-1 font-semibold">Step {d}</h3>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className={th}>Member</th>
                  <th className={th}>Contacted by</th>
                  <th className={th}>Channels</th>
                </tr>
              </thead>
              <tbody>
                {kit.routes
                  .filter((x) => x.depth === d)
                  .map((x) => (
                    <tr key={x.personId} style={{ breakInside: 'avoid' }}>
                      <td className={td}>{x.name}</td>
                      <td className={td}>{x.contactedBy.join(', ')}</td>
                      <td className={td}>{x.channels.join(', ')}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </Section>

      <Section title="Not reached in baseline">
        {kit.unreachedAtBaseline.length === 0 ? (
          <p className="text-sm">None. Every available member is reached.</p>
        ) : (
          <ul className="list-disc pl-5 text-sm">
            {kit.unreachedAtBaseline.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Approved backup links" pageBreak>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>From</th>
              <th className={th}>To</th>
              <th className={th}>Channel</th>
              <th className={th}>Recommended</th>
            </tr>
          </thead>
          <tbody>
            {kit.approvedBackups.length === 0 && (
              <tr>
                <td className={td} colSpan={4}>No backup links defined.</td>
              </tr>
            )}
            {kit.approvedBackups.map((b) => (
              <tr key={b.id} style={{ breakInside: 'avoid' }}>
                <td className={td}>{b.fromName}</td>
                <td className={td}>{b.toName}</td>
                <td className={td}>{b.channel}</td>
                <td className={td}>{b.recommended ? 'Yes (recommended)' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Resilience results">
        <table className="mb-3 w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Measure</th>
              <th className={th}>Baseline</th>
              <th className={th}>With recommended backups</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={td}>First selected scenario</td>
              <td className={td}>{formatPercent(r.baselineReachability)}</td>
              <td className={td}>{formatPercent(r.recoveredReachability)}</td>
            </tr>
            <tr>
              <td className={td}>Average</td>
              <td className={td}>{formatPercent(r.averageBaseline)}</td>
              <td className={td}>{formatPercent(r.averageRecovered)}</td>
            </tr>
            <tr>
              <td className={td}>Worst{r.worstScenarioLabel ? ` (${r.worstScenarioLabel})` : ''}</td>
              <td className={td}>{formatPercent(r.worstBaseline)}</td>
              <td className={td}>{formatPercent(r.worstRecovered)}</td>
            </tr>
          </tbody>
        </table>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Scenario</th>
              <th className={th}>Baseline</th>
              <th className={th}>Recovered</th>
              <th className={th}>Unrecoverable members</th>
            </tr>
          </thead>
          <tbody>
            {r.scenarios.length === 0 && (
              <tr>
                <td className={td} colSpan={4}>No scenarios selected.</td>
              </tr>
            )}
            {r.scenarios.map((s) => (
              <tr key={s.label} style={{ breakInside: 'avoid' }}>
                <td className={td}>{s.label}</td>
                <td className={td}>{formatPercent(s.baselineReachability)}</td>
                <td className={td}>{formatPercent(s.recoveredReachability)}</td>
                <td className={td}>{s.unrecoverable.length ? s.unrecoverable.join(', ') : 'None'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Critical members">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>Member</th>
              <th className={th}>Reachability without</th>
              <th className={th}>Newly isolated</th>
            </tr>
          </thead>
          <tbody>
            {kit.criticalMembers.length === 0 && (
              <tr>
                <td className={td} colSpan={3}>No critical members identified.</td>
              </tr>
            )}
            {kit.criticalMembers.map((m) => (
              <tr key={m.personId} style={{ breakInside: 'avoid' }}>
                <td className={td}>{m.name}</td>
                <td className={td}>{formatPercent(m.reachabilityWithout)}</td>
                <td className={td}>{m.newlyIsolated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Simulation limitations">
        <ul className="list-disc pl-5 text-sm">
          {kit.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Section>

      <footer className="mt-8 grid grid-cols-2 gap-8 text-sm" style={{ breakInside: 'avoid' }}>
        <p>Reviewed by: ______________________</p>
        <p>Date: ______________________</p>
      </footer>
    </article>
  )
}
