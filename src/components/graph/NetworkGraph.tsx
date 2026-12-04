import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactFlow, {
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Connection as FlowConnection,
  type Node,
  type OnSelectionChangeParams,
} from 'reactflow'
import 'reactflow/dist/style.css'
import type { FailureScenario, GraphStatus, Network } from '@/types'
import { countStatuses, summaryText } from '@/store/graphStatus'
import { btnSecondaryClass } from '@/components/common/styles'
import { toFlowElements, resolveStatuses, type PersonNodeData } from './flowElements'
import { GraphLegend } from './GraphLegend'
import { PersonNode } from './PersonNode'

const nodeTypes = { person: PersonNode }

export interface NetworkGraphProps {
  network: Network
  failures: FailureScenario
  /** Connection ids failed in this scenario (computed by the engine). */
  failedConnectionIds: readonly string[]
  activeBackupIds: readonly string[]
  highlightedConnectionIds: readonly string[]
  isolatedIds: readonly string[]
  ariaLabel: string
  /** Engine-computed node statuses (preferred over isolatedIds when given). */
  statusById?: Readonly<Record<string, GraphStatus>>
  showLegend?: boolean
  /** Text fallback line under the graph. Default true. */
  showSummary?: boolean
  editable?: boolean
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  onMovePerson?: (id: string, position: { x: number; y: number }) => void
  /** Returns an error message, or null on success. */
  onConnectPeople?: (from: string, to: string) => string | null
}

function GraphInner({
  network,
  failures,
  failedConnectionIds,
  activeBackupIds,
  highlightedConnectionIds,
  isolatedIds,
  ariaLabel,
  statusById,
  showLegend = true,
  showSummary = true,
  editable = false,
  selectedId = null,
  onSelect,
  onMovePerson,
  onConnectPeople,
}: NetworkGraphProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow()
  const [connError, setConnError] = useState<string | null>(null)

  const { nodes, edges } = useMemo(
    () =>
      toFlowElements({
        network,
        failures,
        failedConnectionIds,
        activeBackupIds,
        highlightedConnectionIds,
        isolatedIds,
        statusById,
        editable,
        selectedId,
      }),
    [
      network,
      failures,
      failedConnectionIds,
      activeBackupIds,
      highlightedConnectionIds,
      isolatedIds,
      statusById,
      editable,
      selectedId,
    ],
  )

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<PersonNodeData>(nodes)
  useEffect(() => setRfNodes(nodes), [nodes, setRfNodes])

  const statuses = useMemo(
    () =>
      resolveStatuses({
        network,
        failures,
        failedConnectionIds,
        activeBackupIds,
        highlightedConnectionIds,
        isolatedIds,
        statusById,
      }),
    [network, failures, failedConnectionIds, activeBackupIds, highlightedConnectionIds, isolatedIds, statusById],
  )

  const handleConnect = useCallback(
    (c: FlowConnection) => {
      if (!c.source || !c.target || !onConnectPeople) return
      setConnError(onConnectPeople(c.source, c.target))
    },
    [onConnectPeople],
  )

  const handleSelection = useCallback(
    ({ nodes: sel }: OnSelectionChangeParams) => {
      onSelect?.(sel.length > 0 ? sel[0].id : null)
    },
    [onSelect],
  )

  const handleDragStop = useCallback(
    (_: unknown, node: Node) => onMovePerson?.(node.id, node.position),
    [onMovePerson],
  )

  if (network.people.length === 0) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-40 w-full items-center justify-center rounded border border-slate-700 bg-midnight text-sm text-slate-400"
      >
        No people yet. Add a person to see the network.
      </div>
    )
  }

  return (
    <div>
      <div className="mb-1 flex justify-end gap-2">
        <button type="button" className={btnSecondaryClass} aria-label="Zoom in" onClick={() => void zoomIn()}>
          +
        </button>
        <button type="button" className={btnSecondaryClass} aria-label="Zoom out" onClick={() => void zoomOut()}>
          −
        </button>
        <button
          type="button"
          className={btnSecondaryClass}
          onClick={() => void fitView({ padding: 0.2 })}
        >
          Fit view
        </button>
      </div>
      <div
        role="group"
        aria-label={ariaLabel}
        className="h-80 w-full rounded border border-slate-700 bg-midnight"
      >
        <ReactFlow
          nodes={rfNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          nodesDraggable={editable}
          nodesConnectable={editable}
          elementsSelectable={editable}
          nodesFocusable
          // React Flow's default Space "pan" shortcut calls preventDefault on keydown, which stops
          // Space from activating focused buttons elsewhere on the page.
          panActivationKeyCode={null}
          // Backspace/Delete would remove a node from React Flow only, not from the network store.
          // People are removed through the table or inspector.
          deleteKeyCode={null}
          onNodeDragStop={editable ? handleDragStop : undefined}
          onConnect={editable ? handleConnect : undefined}
          onSelectionChange={editable ? handleSelection : undefined}
          fitView
          minZoom={0.2}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
        </ReactFlow>
      </div>
      {connError && (
        <p role="alert" className="mt-1 text-sm text-fail">
          {connError}
        </p>
      )}
      {showSummary && <p className="mt-1 text-sm">{summaryText(countStatuses(statuses))}</p>}
      {showLegend && <GraphLegend />}
    </div>
  )
}

export function NetworkGraph(props: NetworkGraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  )
}
