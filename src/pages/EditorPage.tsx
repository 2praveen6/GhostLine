import React from 'react'
import { GraphCanvas } from '@/components/graph/GraphCanvas'
import { GraphToolbar } from '@/components/graph/GraphToolbar'
import { SimulationPanel } from '@/components/simulation/SimulationPanel'
import { MetricsDashboard } from '@/components/metrics/MetricsDashboard'
import { CriticalityList } from '@/components/metrics/CriticalityList'

export function EditorPage() {
  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100">
      <GraphToolbar />
      <div className="flex flex-1 overflow-hidden">
        {/* Main canvas */}
        <div className="flex-1 relative">
          <GraphCanvas />
        </div>

        {/* Right sidebar */}
        <div className="w-72 flex flex-col gap-3 p-3 overflow-y-auto border-l border-slate-700 bg-slate-900">
          <SimulationPanel />
          <MetricsDashboard />
          <CriticalityList />
        </div>
      </div>
    </div>
  )
}
