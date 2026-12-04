import { useState } from 'react'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { NetworkBuilderPage } from '@/pages/NetworkBuilderPage'
import { GhostScanPage } from '@/pages/GhostScanPage'
import { RevivalEnginePage } from '@/pages/RevivalEnginePage'
import { LastSignalKitPage } from '@/pages/LastSignalKitPage'
import { ConnectionStatus } from '@/components/common/ConnectionStatus'

import { DrillPage } from '@/pages/DrillPage'

type Tab = 'projects' | 'builder' | 'scan' | 'revival' | 'kit' | 'drill'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'projects', label: 'Projects' },
  { id: 'builder', label: 'Network Builder' },
  { id: 'scan', label: 'Ghost Scan' },
  { id: 'revival', label: 'Revival Engine' },
  { id: 'kit', label: 'Last Signal Kit' },
  { id: 'drill', label: 'Drill' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('builder')
  return (
    <div className="min-h-full bg-[#090E19] text-slate-100">
      <header className="no-print flex items-center justify-between border-b border-slate-700 px-6 py-3">
        <div>
          <h1 className="text-xl font-bold text-[#A78BFA]">GhostLine</h1>
          <p className="text-xs text-slate-400">Emergency communication planning (simulation only)</p>
        </div>
        <ConnectionStatus />
      </header>
      <nav aria-label="Main" className="no-print flex gap-2 border-b border-slate-700 px-6 py-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA] ${
              tab === t.id ? 'bg-[#A78BFA] text-[#090E19]' : 'bg-[#151D30] text-slate-200 hover:bg-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <main className="mx-auto max-w-7xl p-6">
        {tab === 'projects' ? <ProjectsPage /> : tab === 'builder' ? <NetworkBuilderPage /> : tab === 'scan' ? <GhostScanPage /> : tab === 'revival' ? <RevivalEnginePage /> : tab === 'drill' ? <DrillPage /> : <LastSignalKitPage />}
      </main>
    </div>
  )
}
