import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '@/App'
import { useNetworkStore } from '@/store/networkStore'

// axe-core is not installed (and no new dependencies are allowed), so names are
// computed from the standard sources: aria-labelledby, aria-label, <label>, content, title.
function accessibleName(el: Element): string {
  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
    if (text) return text
  }
  const aria = el.getAttribute('aria-label')?.trim()
  if (aria) return aria
  const labels = (el as HTMLInputElement).labels
  if (labels && labels.length > 0) {
    const text = Array.from(labels)
      .map((l) => l.textContent ?? '')
      .join(' ')
      .trim()
    if (text) return text
  }
  const tag = el.tagName.toLowerCase()
  if (tag === 'button' || tag === 'a') {
    const clone = el.cloneNode(true) as Element
    clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
    const text = (clone.textContent ?? '').trim()
    if (text) return text
  }
  return el.getAttribute('title')?.trim() ?? ''
}

const CONTROLS = 'button, input, select, textarea, a[href]'

function unnamedControls(root: HTMLElement = document.body): string[] {
  return Array.from(root.querySelectorAll(CONTROLS))
    .filter((el) => (el as HTMLInputElement).type !== 'hidden')
    .filter((el) => accessibleName(el) === '')
    .map((el) => el.outerHTML.slice(0, 120))
}

/** A visible-text button/link whose aria-label drops its visible text fails WCAG 2.5.3. */
function labelMismatches(root: HTMLElement = document.body): string[] {
  const bad: string[] = []
  for (const el of Array.from(root.querySelectorAll('button[aria-label], a[aria-label]'))) {
    const clone = el.cloneNode(true) as Element
    clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
    const visible = (clone.textContent ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
    const name = (el.getAttribute('aria-label') ?? '').toLowerCase()
    // Single-glyph buttons (+, −) are symbols with a descriptive label by design.
    if (visible.length > 1 && !name.includes(visible)) bad.push(`${name} / ${visible}`)
  }
  return bad
}

const NAV = [
  'Command Center',
  'Projects',
  'Network Builder',
  'Ghost Scan',
  'Revival Engine',
  'Last Signal Kit',
  'Drill',
]

beforeEach(() => {
  cleanup()
  localStorage.clear()
  const s = useNetworkStore.getState()
  s.loadScenario('small-school')
  s.clearFailures()
})
afterEach(cleanup)

const flush = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 20)) })

describe('accessible names', () => {
  it('accessibleName helper detects an unnamed control', () => {
    const { container } = render(
      <div>
        <button type="button" />
        <input aria-label="ok" />
        <input />
      </div>,
    )
    expect(unnamedControls(container)).toHaveLength(2)
  })

  it.each(NAV)('every control on "%s" has a non-empty accessible name', async (label) => {
    render(<App />)
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: label }))
    await flush()
    expect(unnamedControls()).toEqual([])
    expect(labelMismatches()).toEqual([])
  })

  it('names every control on pages in their populated states', async () => {
    useNetworkStore.getState().toggleChannelFailure('SMS')
    render(<App />)
    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    // Network Builder with a selected person (opens the inspector).
    fireEvent.click(nav.getByRole('button', { name: 'Network Builder' }))
    fireEvent.click(screen.getAllByRole('button', { name: /select .* in graph/i })[0])
    await flush()
    expect(screen.getByLabelText('Name', { selector: '#inspector-name' })).toBeInTheDocument()
    expect(unnamedControls()).toEqual([])
    // Drill with a running drill, at the diagnose and revive steps.
    fireEvent.click(nav.getByRole('button', { name: 'Drill' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Start drill' })[0])
    for (let i = 0; i < 4; i++) {
      expect(unnamedControls()).toEqual([])
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    expect(unnamedControls()).toEqual([])
    // Guided demo bar.
    fireEvent.click(nav.getByRole('button', { name: 'Command Center' }))
    fireEvent.click(screen.getByRole('button', { name: 'Try Live Demo' }))
    expect(screen.getByRole('region', { name: 'Guided demo' })).toBeInTheDocument()
    expect(unnamedControls()).toEqual([])
  })

  it('collapsed sidebar and open drawer controls keep names', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(unnamedControls()).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(unnamedControls()).toEqual([])
  })
})
