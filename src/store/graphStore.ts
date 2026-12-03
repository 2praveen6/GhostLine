import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { Graph, NodeId, EdgeId } from '@/types'
import {
  emptyGraph,
  createNode,
  removeNode,
  updateNode,
  createEdge,
  removeEdge,
  updateEdge,
} from '@/engine/graph'
import type { GraphNode, GraphEdge } from '@/types'

interface GraphState {
  graph: Graph
  history: Graph[]
  future: Graph[]

  // Mutations
  addNode: (partial?: Partial<Omit<GraphNode, 'id'>>) => void
  deleteNode: (nodeId: NodeId) => void
  patchNode: (nodeId: NodeId, patch: Partial<GraphNode>) => void
  addEdge: (source: NodeId, target: NodeId, partial?: Partial<Omit<GraphEdge, 'id' | 'source' | 'target'>>) => void
  deleteEdge: (edgeId: EdgeId) => void
  patchEdge: (edgeId: EdgeId, patch: Partial<GraphEdge>) => void
  setGraph: (graph: Graph) => void
  reset: () => void

  // Undo / redo
  undo: () => void
  redo: () => void
}

function snapshot(state: GraphState, next: Graph): void {
  state.history.push(state.graph)
  state.future = []
  state.graph = next
}

export const useGraphStore = create<GraphState>()(
  immer((set) => ({
    graph: emptyGraph(),
    history: [],
    future: [],

    addNode: (partial) =>
      set((s) => {
        snapshot(s, createNode(s.graph, partial))
      }),

    deleteNode: (nodeId) =>
      set((s) => {
        snapshot(s, removeNode(s.graph, nodeId))
      }),

    patchNode: (nodeId, patch) =>
      set((s) => {
        snapshot(s, updateNode(s.graph, nodeId, patch))
      }),

    addEdge: (source, target, partial) =>
      set((s) => {
        snapshot(s, createEdge(s.graph, source, target, partial))
      }),

    deleteEdge: (edgeId) =>
      set((s) => {
        snapshot(s, removeEdge(s.graph, edgeId))
      }),

    patchEdge: (edgeId, patch) =>
      set((s) => {
        snapshot(s, updateEdge(s.graph, edgeId, patch))
      }),

    setGraph: (graph) =>
      set((s) => {
        snapshot(s, graph)
      }),

    reset: () =>
      set((s) => {
        snapshot(s, emptyGraph())
      }),

    undo: () =>
      set((s) => {
        const prev = s.history.pop()
        if (prev) {
          s.future.push(s.graph)
          s.graph = prev
        }
      }),

    redo: () =>
      set((s) => {
        const next = s.future.pop()
        if (next) {
          s.history.push(s.graph)
          s.graph = next
        }
      }),
  }))
)
