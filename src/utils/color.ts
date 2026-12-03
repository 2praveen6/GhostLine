/** Map a 0–1 score to a hex color interpolating green → yellow → red. */
export function scoreToColor(score: number): string {
  const r = Math.round(255 * Math.min(1, score * 2))
  const g = Math.round(255 * Math.min(1, (1 - score) * 2))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}00`
}

export const COLORS = {
  node: '#4f8ef7',
  nodeFailed: '#ef4444',
  nodeHighlight: '#f59e0b',
  edge: '#94a3b8',
  edgeFailed: '#ef4444',
  edgeBridge: '#f97316',
  background: '#0f172a',
  surface: '#1e293b',
  text: '#e2e8f0',
  textMuted: '#94a3b8',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
}
