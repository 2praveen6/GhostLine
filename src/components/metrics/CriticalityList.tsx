import React, { useMemo } from 'react'
import { useGraphStore } from '@/store/graphStore'
import { computeCriticality } from '@/engine/criticality'
import { Panel } from '@/components/common/Panel'
import { Badge } from '@/components/common/Badge'
import { fmtPercent } from '@/utils/format'

export function CriticalityList() {
  const { graph } = useGraphStore()
  const report = useMemo(() => computeCriticality(graph), [graph])

  const topNodes = report.nodes.slice(0, 5)
  const bridgeEdges = report.edges.filter((e) => e.bridging).slice(0, 5)

  return (
    <Panel title="Criticality">
      <div className="space-y-4">
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Top Nodes</p>
          {topNodes.length === 0 && (
            <p className="text-xs text-slate-500">No active nodes.</p>
          )}
          <ul className="space-y-1">
            {topNodes.map((nc) => {
              const node = graph.nodes.find((n) => n.id === nc.nodeId)
              return (
                <li key={nc.nodeId} className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 truncate max-w-[120px]">
                    {node?.label ?? nc.nodeId}
                  </span>
                  <Badge color={nc.score > 0.6 ? 'red' : nc.score > 0.3 ? 'yellow' : 'green'}>
                    {fmtPercent(nc.score)}
                  </Badge>
                </li>
              )
            })}
          </ul>
        </div>

        {bridgeEdges.length > 0 && (
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Bridge Edges</p>
            <ul className="space-y-1">
              {bridgeEdges.map((ec) => {
                const edge = graph.edges.find((e) => e.id === ec.edgeId)
                return (
                  <li key={ec.edgeId} className="flex justify-between items-center text-xs">
                    <span className="text-slate-300 font-mono text-xs truncate max-w-[140px]">
                      {edge ? `${edge.source.slice(0, 6)}…→${edge.target.slice(0, 6)}…` : ec.edgeId}
                    </span>
                    <Badge color="red">Bridge</Badge>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  )
}
