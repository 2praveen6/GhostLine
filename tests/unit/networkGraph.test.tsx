import { describe, expect, it } from 'vitest'
import { MarkerType } from 'reactflow'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { EMPTY_FAILURES } from '@/engine/failures'
import { computeGraphStatus } from '@/store/graphStatus'
import { toFlowElements } from '@/components/graph/flowElements'
import type { Network } from '@/types'

function base(net: Network) {
  const g = computeGraphStatus(net, EMPTY_FAILURES)
  return {
    network: net,
    failures: EMPTY_FAILURES,
    failedConnectionIds: g.failedConnectionIds,
    activeBackupIds: [] as string[],
    highlightedConnectionIds: [] as string[],
    isolatedIds: [] as string[],
    statusById: g.statusById,
  }
}

describe('toFlowElements', () => {
  const net = SAMPLE_SCENARIOS[0].build()

  it('maps every person and connection with channel labels and arrow markers', () => {
    const { nodes, edges } = toFlowElements(base(net))
    expect(nodes).toHaveLength(net.people.length)
    expect(edges).toHaveLength(net.connections.length)
    for (const e of edges) {
      expect(e.markerEnd).toMatchObject({ type: MarkerType.ArrowClosed })
    }
    const primary = net.connections.filter((c) => !c.isBackup)[0]
    expect(edges.find((e) => e.id === primary.id)?.label).toBe(primary.channel)
    expect(nodes.every((n) => n.draggable === false)).toBe(true)
  })

  it('styles failed, backup and recommended edges', () => {
    const primary = net.connections.find((c) => !c.isBackup)!
    const backup = net.connections.find((c) => c.isBackup)
    const input = {
      ...base(net),
      failedConnectionIds: [primary.id],
      highlightedConnectionIds: backup ? [backup.id] : [],
    }
    const { edges } = toFlowElements(input)
    const failed = edges.find((e) => e.id === primary.id)!
    expect(failed.label).toBe(`${primary.channel} – failed`)
    expect(failed.style?.strokeDasharray).toBeDefined()
    if (backup) {
      const rec = edges.find((e) => e.id === backup.id)!
      expect(rec.label).toBe('+ backup')
      expect(rec.style).toMatchObject({ stroke: '#34D399', strokeWidth: 4 })
    }
  })

  it('labels unused backups and enables dragging when editable', () => {
    const backup = net.connections.find((c) => c.isBackup)
    const { nodes, edges } = toFlowElements({ ...base(net), editable: true, selectedId: net.people[0].id })
    expect(nodes.every((n) => n.draggable)).toBe(true)
    expect(nodes[0].selected).toBe(true)
    if (backup) {
      expect(edges.find((e) => e.id === backup.id)?.label).toBe('backup')
    }
  })

  it('returns no elements for an empty network', () => {
    const empty: Network = { id: 'e', name: 'e', people: [], connections: [] }
    expect(toFlowElements(base(empty))).toEqual({ nodes: [], edges: [] })
  })
})
