import { useOnlineStatus } from '@/pwa/useOnlineStatus'
import { StatusDot } from './StatusDot'

export function ConnectionStatus() {
  const online = useOnlineStatus()
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 ${
        online ? 'border-recover/60' : 'border-warn/60'
      }`}
    >
      <StatusDot
        tone={online ? 'good' : 'warn'}
        label={online ? 'Online' : 'Offline — working from this device'}
      />
    </span>
  )
}
