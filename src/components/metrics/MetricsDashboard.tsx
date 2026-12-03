import React, { useMemo } from 'react'
import { useGraphStore } from '@/store/graphStore'
import { computeMetrics } from '@/engine/metrics'
import { Panel } from '@/components/common/Panel'
import { Badge } from '@/components/common/Badge'
import { fmtPercent } from '@/utils/format'

function MetricRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center py-1 border-b border-slate-700 last:border-0">
      <span className="text-slate-400 text-xs">{label}</span>
      <span className="text-slate-200 text-xs font-mono">{value}</span>
    </div>
  )
}

export function MetricsDashboard() {
  const { graph } = useGraphStore()
  const metrics = useMemo(() => computeMetrics(graph), [graph])

  const connectivityColor =
    metrics.connectivity > 0.9 ? 'green' : metrics.connectivity > 0.5 ? 'yellow' : 'red'

  return (
    <Panel title="Network Metrics">
      <div className="space-y-0">
        <MetricRow label="Nodes" value={metrics.nodeCount} />
        <MetricRow label="Edges" value={metrics.edgeCount} />
        <MetricRow label="Density" value={fmtPercent(metrics.density)} />
        <MetricRow label="Avg Degree" value={metrics.avgDegree.toFixed(2)} />
        <MetricRow
          label="Avg Path Length"
          value={isFinite(metrics.avgPathLength) ? metrics.avgPathLength.toFixed(2) : '∞'}
        />
        <MetricRow
          label="Connectivity"
          value={<Badge color={connectivityColor}>{fmtPercent(metrics.connectivity)}</Badge>}
        />
        <MetricRow
          label="Alg. Connectivity"
          value={metrics.algebraicConnectivity.toFixed(3)}
        />
      </div>
    </Panel>
  )
}
