/** Format a 0–1 fraction as a percentage string, e.g. 0.857 → "85.7%" */
export function fmtPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`
}

/** Format a 0–1 fraction as "NN.N%"; null means not applicable. */
export function formatPercent(value: number | null): string {
  return value === null ? 'N/A' : fmtPercent(value)
}

/** Format a latency in ms, collapsing to µs or s as appropriate. */
export function fmtLatency(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)} µs`
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${ms.toFixed(1)} ms`
}

/** Format bandwidth in Mbps → Gbps if large enough. */
export function fmtBandwidth(mbps: number): string {
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(1)} Gbps`
  return `${mbps.toFixed(0)} Mbps`
}

/** Clamp a number to [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Truncate a string to `maxLen` characters, appending '…' if truncated. */
export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen - 1) + '…'
}
