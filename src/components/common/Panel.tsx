import React from 'react'

interface PanelProps {
  title?: string
  className?: string
  children: React.ReactNode
}

export function Panel({ title, className = '', children }: PanelProps) {
  return (
    <div className={`bg-surface border border-line rounded-lg ${className}`}>
      {title && (
        <div className="px-4 py-3 border-b border-line">
          <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  )
}
