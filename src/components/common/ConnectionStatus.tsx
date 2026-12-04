import { useOnlineStatus } from '@/pwa/useOnlineStatus'

export function ConnectionStatus() {
  const online = useOnlineStatus()
  const color = online ? '#34D399' : '#FBBF24'
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs"
      style={{ color, borderColor: color }}
    >
      <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {online ? 'Online' : 'Offline — working from this device'}
    </span>
  )
}
