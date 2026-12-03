import { useMemo } from 'react'
import ReactFlow, { type Edge, type Node } from 'reactflow'
import 'reactflow/dist/style.css'
import type { FailureScenario, Network } from '@/types'

interface NetworkGraphProps {
  network: Network
  failures: FailureScenario
  /** Connection ids failed in this scenario (computed by the engine). */
  failedConnectionIds: readonly string[]
  activeBackupIds: readonly string[]
  highlightedConnectionIds: readonly string[]
  isolatedIds: readonly string[]
  ariaLabel: string
}

export function NetworkGraph({
  network,
  failures,
  failedConnectionIds,
  activeBackupIds,
  highlightedConnectionIds,
  isolatedIds,
  ariaLabel,
}: NetworkGraphProps) {
  const nodes = useMemo<Node[]>(() => {
    const isolated = new Set(isolatedIds)
    return network.people.map((p) => {
      const down = !p.available || failures.unavailablePersonIds.includes(p.id)
      const border = isolated.has(p.id) ? '#F87171' : down ? '#64748B' : '#334155'
      return {
        id: p.id,
        position: p.position,
        data: { label: p.name },
        draggable: false,
        selectable: false,
        style: {
          background: down ? '#374151' : p.role === 'coordinator' ? '#A78BFA' : '#475569',
          color: p.role === 'coordinator' && !down ? '#090E19' : '#F1F5F9',
          border: `2px solid ${border}`,
          opacity: down ? 0.5 : 1,
          textDecoration: down ? 'line-through' : 'none',
          fontSize: 12,
          padding: 6,
        },
      }
    })
  }, [network.people, failures.unavailablePersonIds, isolatedIds])

  const edges = useMemo<Edge[]>(() => {
    const active = new Set(activeBackupIds)
    const highlighted = new Set(highlightedConnectionIds)
    const failed = new Set(failedConnectionIds)
    return network.connections.map((c) => {
      const isRecommended = (c.isBackup && active.has(c.id)) || highlighted.has(c.id)
      let style: Edge['style']
      if (isRecommended) style = { stroke: '#34D399', strokeWidth: 4 }
      else if (failed.has(c.id)) style = { stroke: '#F87171', strokeDasharray: '6 4' }
      else if (c.isBackup) style = { stroke: '#64748B', strokeDasharray: '3 5', opacity: 0.35 }
      else style = { stroke: '#94A3B8' }
      return {
        id: c.id,
        source: c.from,
        target: c.to,
        animated: false,
        style,
      }
    })
  }, [network.connections, activeBackupIds, highlightedConnectionIds, failedConnectionIds])

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="h-80 w-full rounded border border-slate-700 bg-[#090E19]"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        fitView
        proOptions={{ hideAttribution: true }}
      />
    </div>
  )
}
