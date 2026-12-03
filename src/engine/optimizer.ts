import type { Graph, OptimizationSuggestion, NodeId } from '@/types'
import { buildAdjacency, bfsReachable } from './graph'
import { findBridges } from './criticality'

// ─── Suggest redundant edges for every bridge ─────────────────────────────────

function suggestRedundancy(graph: Graph): OptimizationSuggestion[] {
  const bridges = findBridges(graph)
  const suggestions: OptimizationSuggestion[] = []

  for (const edgeId of bridges) {
    const edge = graph.edges.find((e) => e.id === edgeId)
    if (!edge) continue
    suggestions.push({
      type: 'add-edge',
      description: `Add a redundant path between "${edge.source}" and "${edge.target}" — this edge is a bridge.`,
      impact: 0.8,
      source: edge.source,
      target: edge.target,
      edgeId,
    })
  }

  return suggestions
}

// ─── Identify isolated or near-isolated nodes ─────────────────────────────────

function suggestIsolationFixes(graph: Graph): OptimizationSuggestion[] {
  const adj = buildAdjacency(graph)
  const suggestions: OptimizationSuggestion[] = []

  for (const [nodeId, neighbours] of adj) {
    if (neighbours.length === 1) {
      suggestions.push({
        type: 'add-edge',
        description: `Node "${nodeId}" has only one connection. Add a second link to increase resilience.`,
        impact: 0.5,
        source: nodeId,
      })
    } else if (neighbours.length === 0) {
      suggestions.push({
        type: 'add-edge',
        description: `Node "${nodeId}" is fully isolated. Connect it to the main network.`,
        impact: 0.9,
        source: nodeId,
      })
    }
  }

  return suggestions
}

// ─── Full optimizer run ───────────────────────────────────────────────────────

export function computeOptimizations(graph: Graph): OptimizationSuggestion[] {
  const redundancy = suggestRedundancy(graph)
  const isolation = suggestIsolationFixes(graph)

  return [...redundancy, ...isolation].sort((a, b) => b.impact - a.impact)
}
