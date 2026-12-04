import { useEffect, useRef } from 'react'
import { Tooltip } from '@/components/common/Tooltip'
import { focusRing } from '@/components/common/styles'
import { LogoMark } from './LogoMark'
import type { NavItem, PageId } from './nav'

interface SidebarProps {
  items: readonly NavItem[]
  active: PageId
  onNavigate: (id: PageId) => void
  collapsed: boolean
  onToggleCollapsed: () => void
  drawerOpen: boolean
}

export const SIDEBAR_ID = 'app-sidebar'

export function Sidebar({ items, active, onNavigate, collapsed, onToggleCollapsed, drawerOpen }: SidebarProps) {
  const firstRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (drawerOpen) firstRef.current?.focus()
  }, [drawerOpen])

  const groups: Array<{ name: string; items: NavItem[] }> = []
  for (const item of items) {
    const g = groups.find((x) => x.name === item.group)
    if (g) g.items.push(item)
    else groups.push({ name: item.group, items: [item] })
  }

  // Labels hide only at md+ when collapsed; the mobile drawer always shows labels.
  const hideWhenCollapsed = collapsed ? 'md:hidden' : ''
  let first = true

  return (
    <aside
      id={SIDEBAR_ID}
      data-drawer-open={drawerOpen}
      className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform md:translate-x-0 md:transition-[width] ${
        drawerOpen ? 'translate-x-0' : '-translate-x-full'
      } ${collapsed ? 'md:w-16' : 'md:w-60'}`}
    >
      <div className="flex items-center gap-2 border-b border-line px-3 py-3">
        <LogoMark />
        <span className={`text-lg font-bold text-violet ${hideWhenCollapsed}`}>GhostLine</span>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((g) => (
          <div key={g.name} role="group" aria-label={g.name} className="mb-3">
            <p className={`mb-1 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 ${hideWhenCollapsed}`}>
              {g.name}
            </p>
            <ul className="space-y-1">
              {g.items.map((item) => {
                const isActive = item.id === active
                const ref = first ? firstRef : undefined
                first = false
                const button = (
                  <button
                    ref={ref}
                    type="button"
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onNavigate(item.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors ${focusRing} ${
                      isActive ? 'bg-violet text-midnight' : 'text-slate-200 hover:bg-surface2'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-[11px] font-bold ${
                        isActive ? 'bg-midnight/20' : 'bg-surface2'
                      }`}
                    >
                      {item.initials}
                    </span>
                    <span className={hideWhenCollapsed}>{item.label}</span>
                  </button>
                )
                return <li key={item.id}>{collapsed ? <Tooltip text={item.label}>{button}</Tooltip> : button}</li>
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="hidden border-t border-line p-2 md:block">
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={SIDEBAR_ID}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleCollapsed}
          className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-300 hover:bg-surface2 ${focusRing}`}
        >
          <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center">
            {collapsed ? '»' : '«'}
          </span>
          <span className={hideWhenCollapsed}>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
        </button>
      </div>
    </aside>
  )
}
