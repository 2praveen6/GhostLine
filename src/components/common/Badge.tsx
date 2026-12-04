import React from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'gray'

interface BadgeProps {
  color?: Color
  children: React.ReactNode
}

const colorClass: Record<Color, string> = {
  blue: 'bg-violet/10 text-violet',
  green: 'bg-recover/20 text-recover',
  yellow: 'bg-warn/20 text-warn',
  red: 'bg-fail/10 text-fail',
  gray: 'bg-slate-500/20 text-slate-300',
}

export function Badge({ color = 'gray', children }: BadgeProps) {
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${colorClass[color]}`}>
      {children}
    </span>
  )
}
