import React from 'react'
import { useGraphStore } from '@/store/graphStore'
import { Button } from '@/components/common/Button'
import { BUILT_IN_SCENARIOS } from '@/scenarios'

export function GraphToolbar() {
  const { addNode, reset, undo, redo, setGraph, history, future } = useGraphStore()

  return (
    <div className="flex items-center gap-2 p-2 bg-slate-800 border-b border-slate-700">
      <Button size="sm" onClick={() => addNode()}>
        + Node
      </Button>
      <Button size="sm" variant="secondary" onClick={undo} disabled={history.length === 0}>
        Undo
      </Button>
      <Button size="sm" variant="secondary" onClick={redo} disabled={future.length === 0}>
        Redo
      </Button>
      <div className="ml-auto flex items-center gap-2">
        <select
          className="bg-slate-700 text-slate-200 text-xs rounded px-2 py-1 focus:outline-none"
          defaultValue=""
          onChange={(e) => {
            const scenario = BUILT_IN_SCENARIOS.find((s) => s.id === e.target.value)
            if (scenario) setGraph(scenario.factory())
          }}
        >
          <option value="" disabled>
            Load scenario…
          </option>
          {BUILT_IN_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Button size="sm" variant="danger" onClick={reset}>
          Reset
        </Button>
      </div>
    </div>
  )
}
