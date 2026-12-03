import {
  useCriticalMembers,
  useNetworkStore,
  useScanResult,
} from '@/store/networkStore'
import {
  CHANNELS,
  btnClass,
  btnToggleClass,
  sectionClass,
  tdClass,
  thClass,
} from '@/components/common/styles'

export function GhostScanPage() {
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  const togglePerson = useNetworkStore((s) => s.togglePersonUnavailable)
  const toggleChannel = useNetworkStore((s) => s.toggleChannelFailure)
  const toggleConnection = useNetworkStore((s) => s.toggleConnectionFailure)
  const clearFailures = useNetworkStore((s) => s.clearFailures)
  const scan = useScanResult()
  const critical = useCriticalMembers(10)

  const nameOf = (id: string): string => original.people.find((p) => p.id === id)?.name ?? id
  const names = (ids: string[]): string => (ids.length ? ids.map(nameOf).join(', ') : 'None')

  const reachability =
    scan.reachability === null ? 'N/A' : `${(scan.reachability * 100).toFixed(1)}%`
  const depth = scan.communicationDepth === null ? 'N/A' : String(scan.communicationDepth)
  const pct = (v: number | null): string => (v === null ? 'N/A' : `${(v * 100).toFixed(1)}%`)

  const stats: Array<[string, string]> = [
    ['Sources (coordinators)', String(scan.sources.length)],
    ['Eligible people', String(scan.eligibleCount)],
    ['Reached', String(scan.reachedCount)],
    ['Reachability', reachability],
    ['Communication depth', depth],
  ]

  return (
    <div className="space-y-6">
      <p className="text-sm text-[#FBBF24]">
        Simulation only. Not a guarantee of real-world delivery.
      </p>

      <section className={sectionClass} aria-labelledby="failures-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="failures-heading" className="text-lg font-semibold">Failure controls</h2>
          <button type="button" className={btnClass} onClick={clearFailures}>
            Clear failures
          </button>
        </div>

        <h3 className="mb-1 text-sm font-semibold text-slate-300">Channels</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {CHANNELS.map((c) => {
            const on = failures.failedChannels.includes(c)
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                className={btnToggleClass(on)}
                onClick={() => toggleChannel(c)}
              >
                {c} {on ? 'failed' : 'working'}
              </button>
            )
          })}
        </div>

        <h3 className="mb-1 text-sm font-semibold text-slate-300">People</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {original.people.map((p) => {
            const on = failures.unavailablePersonIds.includes(p.id)
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                className={btnToggleClass(on)}
                onClick={() => togglePerson(p.id)}
              >
                {p.name} {on ? '(unavailable)' : ''}
              </button>
            )
          })}
        </div>

        <details>
          <summary className="cursor-pointer text-sm font-semibold text-slate-300">
            Connections ({failures.failedConnectionIds.length} failed)
          </summary>
          <div className="mt-2 flex max-h-64 flex-wrap gap-2 overflow-auto">
            {original.connections.map((c) => {
              const on = failures.failedConnectionIds.includes(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  className={btnToggleClass(on)}
                  onClick={() => toggleConnection(c.id)}
                >
                  {nameOf(c.from)} → {nameOf(c.to)} ({c.channel}){on ? ' failed' : ''}
                </button>
              )
            })}
          </div>
        </details>
      </section>

      <section className={sectionClass} aria-labelledby="results-heading">
        <h2 id="results-heading" className="mb-3 text-lg font-semibold">Scan results</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded border border-slate-700 p-2">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="text-xl font-semibold text-[#34D399]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-[#34D399]">Reached</h3>
            <p className="text-sm">{names(scan.reached)}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F87171]">Isolated</h3>
            <p className="text-sm">{names(scan.isolated)}</p>
          </div>
        </div>
      </section>

      <section className={sectionClass} aria-labelledby="critical-heading">
        <h2 id="critical-heading" className="mb-3 text-lg font-semibold">
          Critical members (top 10)
        </h2>
        <table className="w-full text-sm">
          <caption className="sr-only">Members ranked by damage if they fail</caption>
          <thead>
            <tr>
              <th scope="col" className={thClass}>Rank</th>
              <th scope="col" className={thClass}>Person</th>
              <th scope="col" className={thClass}>Newly isolated</th>
              <th scope="col" className={thClass}>Drop</th>
              <th scope="col" className={thClass}>Reachability without</th>
            </tr>
          </thead>
          <tbody>
            {critical.map((m, i) => (
              <tr key={m.personId} className="border-t border-slate-700">
                <td className={tdClass}>{i + 1}</td>
                <td className={tdClass}>{m.name}</td>
                <td className={tdClass}>{m.newlyIsolated}</td>
                <td className={tdClass}>{(m.drop * 100).toFixed(1)}%</td>
                <td className={tdClass}>{pct(m.reachabilityWithout)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
