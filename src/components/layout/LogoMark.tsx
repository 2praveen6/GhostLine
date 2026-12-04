export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="6" fill="#151D30" stroke="#2A3550" />
      <line x1="16" y1="8" x2="6" y2="24" stroke="#A78BFA" strokeWidth="1.5" strokeOpacity="0.6" />
      <line x1="16" y1="8" x2="26" y2="24" stroke="#A78BFA" strokeWidth="1.5" strokeOpacity="0.6" />
      <line x1="6" y1="24" x2="26" y2="24" stroke="#A78BFA" strokeWidth="1.5" strokeOpacity="0.6" strokeDasharray="2 2" />
      <circle cx="16" cy="8" r="3" fill="#A78BFA" />
      <circle cx="6" cy="24" r="3" fill="#34D399" />
      <circle cx="26" cy="24" r="3" fill="#F87171" />
    </svg>
  )
}
