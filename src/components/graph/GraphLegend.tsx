const NODE_ITEMS: Array<[string, string]> = [
  ['★ Source', 'Coordinator that starts the message (violet)'],
  ['✓ Reached', 'Member the message reaches (green ring)'],
  ['! Isolated', 'Member the message cannot reach (red ring)'],
  ['✕ Unavailable', 'Person who cannot send or receive (gray, dashed)'],
]

const EDGE_ITEMS: Array<[string, string]> = [
  ['Channel', 'Active primary link (slate arrow)'],
  ['Channel – failed', 'Failed link (red dashed)'],
  ['backup', 'Backup link not in use (faint dashed)'],
  ['+ backup', 'Recommended backup (green, thick)'],
]

export function GraphLegend() {
  return (
    <details className="mt-2 text-xs text-slate-300">
      <summary className="cursor-pointer font-semibold">Legend</summary>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">
        <ul aria-label="Node legend">
          {NODE_ITEMS.map(([k, v]) => (
            <li key={k}>
              <strong>{k}</strong>: {v}
            </li>
          ))}
        </ul>
        <ul aria-label="Link legend">
          {EDGE_ITEMS.map(([k, v]) => (
            <li key={k}>
              <strong>{k}</strong>: {v}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
