import React, { useCallback } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  type Edge,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { useGraphStore } from '@/store/graphStore'
import type { GraphNode, GraphEdge } from '@/types'
import { COLORS } from '@/utils/color'

// ─── Converters ────────────────────────────────────────────────────────────────

function toFlowNode(n: GraphNode, index: number): Node {
  return {
    id: n.id,
    data: { label: n.label },
    position: { x: (index % 5) * 150, y: Math.floor(index / 5) * 120 },
    style: {
      background: n.failed ? COLORS.nodeFailed : COLORS.node,
      color: '#fff',
      border: 'none',
      borderRadius: 8,
      fontSize: 12,
    },
  }
}

function toFlowEdge(e: GraphEdge): Edge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    style: { stroke: e.failed ? COLORS.edgeFailed : COLORS.edge },
    label: `${e.latency}ms`,
    labelStyle: { fill: COLORS.textMuted, fontSize: 10 },
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GraphCanvas() {
  const { graph, addEdge: storeAddEdge } = useGraphStore()

  const flowNodes = graph.nodes.map(toFlowNode)
  const flowEdges = graph.edges.map(toFlowEdge)

  const [nodes, , onNodesChange] = useNodesState(flowNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges)

  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target) {
        storeAddEdge(connection.source, connection.target)
        setEdges((eds) => addEdge(connection, eds))
      }
    },
    [storeAddEdge, setEdges]
  )

  return (
    <div className="w-full h-full" style={{ background: COLORS.background }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
      >
        <Background color={COLORS.textMuted} gap={24} />
        <Controls />
        <MiniMap nodeColor={() => COLORS.node} maskColor="rgba(0,0,0,0.6)" />
      </ReactFlow>
    </div>
  )
}
