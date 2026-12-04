import { useState } from 'react'
import { useNetworkStore, useScanResult } from '@/store/networkStore'
import { useDemoStore } from '@/store/demoStore'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { formatPercent } from '@/utils/format'
import { MetricCard } from '@/components/common/MetricCard'
import { btnClass, btnSecondaryClass, inputClass, sectionClass } from '@/components/common/styles'
import type { PageId } from '@/components/layout/nav'

const FLOW: ReadonlyArray<{ title: string; text: string; page: PageId; action: string }> = [
  { title: 'Build', text: 'Map who calls whom, on which channel.', page: 'builder', action: 'Open Network Builder' },
  { title: 'Break', text: 'Fail a channel, a person or a link.', page: 'scan', action: 'Open Ghost Scan to break' },
  { title: 'Scan', text: 'See who the message no longer reaches.', page: 'scan', action: 'Open Ghost Scan to scan' },
  { title: 'Revive', text: 'Add permitted backup links within budget.', page: 'revival', action: 'Open Revival Engine' },
  { title: 'Prepare', text: 'Print the plan for your team.', page: 'kit', action: 'Open Last Signal Kit' },
]

export function CommandCenterPage({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  const original = useNetworkStore((s) => s.original)
  const loadScenario = useNetworkStore((s) => s.loadScenario)
  const beginDemo = useNetworkStore((s) => s.beginDemo)
  const loading = useNetworkStore((s) => s.persistence.status === 'loading')
  const startDemo = useDemoStore((s) => s.start)
  const scan = useScanResult()
  const [sampleId, setSampleId] = useState<string>(SAMPLE_SCENARIOS[0].id)

  const coordinators = original.people.filter((p) => p.role === 'coordinator').length
  const backups = original.connections.filter((c) => c.isBackup).length

  const tryDemo = (): void => {
    beginDemo()
    startDemo()
    onNavigate('builder')
  }
  const loadSample = (): void => {
    loadScenario(sampleId)
    onNavigate('builder')
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-gradient-to-br from-surface2 to-surface p-6">
        <h1 className="text-3xl font-bold text-violet">GhostLine</h1>
        <p className="mt-2 max-w-2xl text-base text-slate-200">
          Revive the telephone tree: find who your emergency messages won&apos;t reach, and fix it.
        </p>
        <p className="mt-2 text-sm text-warn">
          Simulation only. No real alerts are sent, and results are not a guarantee of real-world delivery.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className={`${btnClass} px-5 py-2.5 text-base`} onClick={tryDemo} disabled={loading}>
            Try Live Demo
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sample-picker" className="text-sm text-slate-300">Start from sample…</label>
            <select
              id="sample-picker"
              className={inputClass}
              value={sampleId}
              onChange={(e) => setSampleId(e.target.value)}
            >
              {SAMPLE_SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button type="button" className={btnSecondaryClass} onClick={loadSample}>
              Load sample
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          The demo uses a temporary fictional network. Loading a sample replaces the current network.
        </p>
      </section>

      <section aria-labelledby="snapshot-heading">
        <h2 id="snapshot-heading" className="mb-2 text-lg font-semibold">Current network snapshot</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="People" value={String(original.people.length)} />
          <MetricCard label="Coordinators" value={String(coordinators)} />
          <MetricCard label="Connections" value={String(original.connections.length)} />
          <MetricCard label="Reachability" value={formatPercent(scan.reachability)} tone="good" />
          <MetricCard label="Isolated" value={String(scan.isolated.length)} tone={scan.isolated.length > 0 ? 'bad' : 'neutral'} />
          <MetricCard label="Backup links available" value={String(backups)} />
        </dl>
      </section>

      <section aria-labelledby="flow-heading">
        <h2 id="flow-heading" className="mb-2 text-lg font-semibold">How it works</h2>
        <ol className="grid gap-3 md:grid-cols-5">
          {FLOW.map((f, i) => (
            <li key={f.title} className={`${sectionClass} flex flex-col gap-2`}>
              <p className="text-xs text-slate-400">Step {i + 1}</p>
              <h3 className="text-base font-semibold">{f.title}</h3>
              <p className="flex-1 text-sm text-slate-300">{f.text}</p>
              <button type="button" className={btnSecondaryClass} onClick={() => onNavigate(f.page)}>
                {f.action}
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
