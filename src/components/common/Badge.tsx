import React from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'gray'

interface BadgeProps {
  color?: Color
  children: React.ReactNode
}

const colorClass: Record<Color, string> = {
  blue: 'bg-blue-500/20 text-blue-300',
  green: 'bg-green-500/20 text-green-300',
  yellow: 'bg-yellow-500/20 text-yellow-300',
  red: 'bg-red-500/20 text-red-300',
  gray: 'bg-slate-500/20 text-slate-300',
}

export function Badge({ color = 'gray', children }: BadgeProps) {
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${colorClass[color]}`}>
      {children}
    </span>
  )
}
