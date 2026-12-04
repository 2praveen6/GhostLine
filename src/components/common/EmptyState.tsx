import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  text?: string
  action?: ReactNode
}

export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-surface p-6 text-center">
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      {text && <p className="mt-1 text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
