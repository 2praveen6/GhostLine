import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '@/App'
import { SIDEBAR_KEY } from '@/components/layout/nav'

const NAV = [
  'Command Center',
  'Projects',
  'Network Builder',
  'Ghost Scan',
  'Revival Engine',
  'Last Signal Kit',
  'Drill',
]

// React Flow needs ResizeObserver, which jsdom lacks.
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver = globalThis.ResizeObserver ?? (ResizeObserverStub as unknown as typeof ResizeObserver)

beforeEach(() => {
  cleanup()
  localStorage.clear()
})

describe('AppShell', () => {
  it('renders all seven nav items, a skip link and defaults to Command Center', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const buttons = within(nav).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(NAV)
    expect(within(nav).getByRole('button', { name: 'Command Center' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute('href', '#main-content')
  })

  it('sets aria-current and shows the page heading when an item is clicked', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    for (const label of NAV.slice(1)) {
      fireEvent.click(within(nav).getByRole('button', { name: label }))
      expect(within(nav).getByRole('button', { name: label })).toHaveAttribute('aria-current', 'page')
      expect(within(nav).getByRole('button', { name: 'Command Center' })).not.toHaveAttribute('aria-current')
      expect(screen.getByRole('heading', { level: 1, name: label })).toBeInTheDocument()
    }
  })

  it('collapse toggle flips aria-expanded and persists the preference', () => {
    render(<App />)
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    const expand = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('collapsed')
    fireEvent.click(expand)
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('expanded')
  })

  it('opens the mobile drawer and closes it with Escape, returning focus to the menu button', () => {
    render(<App />)
    const menu = screen.getByRole('button', { name: 'Open navigation menu' })
    fireEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
  })
})
