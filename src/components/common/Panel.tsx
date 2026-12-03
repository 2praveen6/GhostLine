import React from 'react'

interface PanelProps {
  title?: string
  className?: string
  children: React.ReactNode
}

export function Panel({ title, className = '', children }: PanelProps) {
  return (
    <div className={`bg-slate-800 border border-slate-700 rounded-lg ${className}`}>
      {title && (
        <div className="px-4 py-3 border-b border-slate-700">
          <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  )
}
