import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ConnectionStatus } from '@/components/common/ConnectionStatus'
import { focusRing } from '@/components/common/styles'
import { Sidebar, SIDEBAR_ID } from './Sidebar'
import { LogoMark } from './LogoMark'
import { NAV_ITEMS, readSidebarCollapsed, writeSidebarCollapsed } from './nav'
import type { PageId } from './nav'

interface AppShellProps {
  active: PageId
  onNavigate: (id: PageId) => void
  /** Rendered directly under the top bar (e.g. the guided demo bar). */
  banner?: ReactNode
  children: ReactNode
}

export function AppShell({ active, onNavigate, banner, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState<boolean>(readSidebarCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const menuRef = useRef<HTMLButtonElement | null>(null)

  const toggleCollapsed = (): void => {
    setCollapsed((c) => {
      writeSidebarCollapsed(!c)
      return !c
    })
  }

  const closeDrawer = useCallback((): void => {
    setDrawerOpen(false)
    menuRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeDrawer()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen, closeDrawer])

  const navigate = (id: PageId): void => {
    setDrawerOpen(false)
    onNavigate(id)
  }

  return (
    <div className="min-h-screen bg-midnight text-slate-100">
      <a
        href="#main-content"
        onClick={() => document.getElementById('main-content')?.focus()}
        className={`sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-violet focus:px-3 focus:py-2 focus:text-midnight ${focusRing}`}
      >
        Skip to main content
      </a>
      <Sidebar
        items={NAV_ITEMS}
        active={active}
        onNavigate={navigate}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        drawerOpen={drawerOpen}
      />
      {drawerOpen && (
        <div
          aria-hidden="true"
          className="no-print fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={closeDrawer}
        />
      )}
      <div className={`app-content ${collapsed ? 'md:ml-16' : 'md:ml-60'}`}>
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-midnight/95 px-4 py-2 backdrop-blur">
          <div className="flex items-center gap-2">
            <button
              ref={menuRef}
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls={SIDEBAR_ID}
              onClick={() => setDrawerOpen(true)}
              className={`rounded-lg border border-line p-2 text-slate-200 hover:bg-surface2 md:hidden ${focusRing}`}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
                <path d="M2 4h14M2 9h14M2 14h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <span className="flex items-center gap-2 md:hidden">
              <LogoMark size={22} />
              <span className="font-bold text-violet">GhostLine</span>
            </span>
            <p className="hidden text-xs text-slate-400 md:block">
              Emergency communication planning (simulation only)
            </p>
          </div>
          <ConnectionStatus />
        </header>
        {banner}
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl p-4 focus:outline-none md:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
