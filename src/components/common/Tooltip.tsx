import { useId } from 'react'
import type { ReactElement } from 'react'
import { cloneElement } from 'react'

interface TooltipProps {
  text: string
  /** Single focusable child; receives aria-describedby. */
  children: ReactElement<{ 'aria-describedby'?: string }>
}

/** CSS-only tooltip: visible on hover and keyboard focus of the wrapped control. */
export function Tooltip({ text, children }: TooltipProps) {
  const id = useId()
  return (
    <span className="group relative inline-flex">
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-line bg-surface2 px-2 py-1 text-xs text-slate-100 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  )
}
