import React from 'react'
import { useGraphStore } from '@/store/graphStore'
import { useSimulationStore } from '@/store/simulationStore'
import { runNodeFailure, runEdgeFailure, runCascadeFailure } from '@/engine/simulator'
import { Panel } from '@/components/common/Panel'
import { Button } from '@/components/common/Button'
import { Badge } from '@/components/common/Badge'
import { fmtPercent } from '@/utils/format'
import type { FailureMode } from '@/types'

export function SimulationPanel() {
  const { graph } = useGraphStore()
  const { result, mode, targetId, running, setResult, setMode, setTarget, setRunning, clear } =
    useSimulationStore()

  function run() {
    if (!targetId) return
    setRunning(true)
    try {
      let res
      if (mode === 'node') res = runNodeFailure(graph, targetId)
      else if (mode === 'edge') res = runEdgeFailure(graph, targetId)
      else res = runCascadeFailure(graph, targetId)
      setResult(res)
    } finally {
      setRunning(false)
    }
  }

  return (
    <Panel title="Simulation" className="w-72">
      <div className="space-y-3 text-sm text-slate-300">
        <div>
          <label className="text-slate-500 text-xs uppercase tracking-wide">Failure Mode</label>
          <div className="flex gap-1 mt-1">
            {(['node', 'edge', 'cascade'] as FailureMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={[
                  'flex-1 rounded py-1 text-xs capitalize transition-colors',
                  mode === m
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600',
                ].join(' ')}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-slate-500 text-xs uppercase tracking-wide">Target ID</label>
          <select
            className="mt-1 w-full bg-slate-700 text-slate-200 text-xs rounded px-2 py-1 focus:outline-none"
            value={targetId ?? ''}
            onChange={(e) => setTarget(e.target.value || null)}
          >
            <option value="">Select a {mode === 'edge' ? 'edge' : 'node'}…</option>
            {mode === 'edge'
              ? graph.edges
                  .filter((e) => !e.failed)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.source} → {e.target}
                    </option>
                  ))
              : graph.nodes
                  .filter((n) => !n.failed)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
          </select>
        </div>

        <div className="flex gap-2">
          <Button size="sm" onClick={run} disabled={!targetId} loading={running}>
            Run
          </Button>
          <Button size="sm" variant="ghost" onClick={clear}>
            Clear
          </Button>
        </div>

        {result && (
          <div className="pt-2 border-t border-slate-700 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Connectivity</span>
              <Badge color={result.connectivity > 0.7 ? 'green' : result.connectivity > 0.3 ? 'yellow' : 'red'}>
                {fmtPercent(result.connectivity)}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Components</span>
              <span>{result.componentCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Isolated nodes</span>
              <span>{result.isolated.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Events</span>
              <span>{result.events.length}</span>
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}
