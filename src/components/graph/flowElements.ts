import { MarkerType, type Edge, type Node } from 'reactflow'
import type { FailureScenario, GraphStatus, Network } from '@/types'

export interface PersonNodeData {
  name: string
  role: 'coordinator' | 'member'
  status: GraphStatus
  editable: boolean
}

export interface FlowInput {
  network: Network
  failures: FailureScenario
  failedConnectionIds: readonly string[]
  activeBackupIds: readonly string[]
  highlightedConnectionIds: readonly string[]
  isolatedIds: readonly string[]
  /** Engine-computed statuses. When absent, derived from the engine-provided id lists. */
  statusById?: Readonly<Record<string, GraphStatus>>
  editable?: boolean
  selectedId?: string | null
}

export function resolveStatuses(input: FlowInput): Record<string, GraphStatus> {
  if (input.statusById) return { ...input.statusById }
  const isolated = new Set(input.isolatedIds)
  const out: Record<string, GraphStatus> = {}
  for (const p of input.network.people) {
    if (!p.available || input.failures.unavailablePersonIds.includes(p.id)) out[p.id] = 'unavailable'
    else if (isolated.has(p.id)) out[p.id] = 'isolated'
    else if (p.role === 'coordinator') out[p.id] = 'coordinator'
    else out[p.id] = 'reached'
  }
  return out
}

export const EDGE_COLORS = {
  primary: '#94A3B8',
  failed: '#F87171',
  backup: '#64748B',
  recommended: '#34D399',
} as const

export function toFlowElements(input: FlowInput): { nodes: Node<PersonNodeData>[]; edges: Edge[] } {
  const statuses = resolveStatuses(input)
  const editable = input.editable ?? false
  const nodes: Node<PersonNodeData>[] = input.network.people.map((p) => ({
    id: p.id,
    type: 'person',
    position: { ...p.position },
    data: { name: p.name, role: p.role, status: statuses[p.id] ?? 'reached', editable },
    draggable: editable,
    selected: input.selectedId === p.id,
  }))

  const active = new Set(input.activeBackupIds)
  const highlighted = new Set(input.highlightedConnectionIds)
  const failed = new Set(input.failedConnectionIds)

  const edges: Edge[] = input.network.connections.map((c) => {
    const recommended = (c.isBackup && active.has(c.id)) || highlighted.has(c.id)
    let color: string = EDGE_COLORS.primary
    let label: string = c.channel
    let style: Edge['style'] = { stroke: color }
    if (recommended) {
      color = EDGE_COLORS.recommended
      label = '+ backup'
      style = { stroke: color, strokeWidth: 4 }
    } else if (failed.has(c.id)) {
      color = EDGE_COLORS.failed
      label = `${c.channel} – failed`
      style = { stroke: color, strokeDasharray: '6 4' }
    } else if (c.isBackup) {
      color = EDGE_COLORS.backup
      label = 'backup'
      style = { stroke: color, strokeDasharray: '3 5', opacity: 0.45 }
    }
    return {
      id: c.id,
      source: c.from,
      target: c.to,
      label,
      animated: false,
      style,
      markerEnd: { type: MarkerType.ArrowClosed, color },
      labelStyle: { fill: '#E2E8F0', fontSize: 10 },
      labelBgStyle: { fill: '#0F172A', fillOpacity: 0.85 },
    }
  })
  return { nodes, edges }
}
