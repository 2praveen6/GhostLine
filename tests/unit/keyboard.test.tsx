import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '@/App'
import { GhostScanPage } from '@/pages/GhostScanPage'
import { NetworkBuilderPage } from '@/pages/NetworkBuilderPage'
import { RevivalEnginePage } from '@/pages/RevivalEnginePage'
import { LastSignalKitPage } from '@/pages/LastSignalKitPage'
import { DrillPage } from '@/pages/DrillPage'
import { useNetworkStore } from '@/store/networkStore'
import { useDrillStore } from '@/store/drillStore'
import css from '../../src/index.css?raw'

beforeEach(() => {
  cleanup()
  localStorage.clear()
  const s = useNetworkStore.getState()
  s.loadScenario('small-school')
  s.clearFailures()
  s.setScenarioKeys(['current'])
  s.setBackupBudget(3)
  useDrillStore.getState().exit()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))

describe('keyboard: app shell', () => {
  it('Tab reaches the skip link first and Enter moves focus to main', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.tab()
    const skip = screen.getByRole('link', { name: /skip to main content/i })
    expect(skip).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(document.getElementById('main-content')).toHaveFocus()
  })

  it('sidebar items are reachable by Tab and Enter activates a page', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.tab() // skip link
    await user.tab() // first nav item
    expect(nav().getByRole('button', { name: 'Command Center' })).toHaveFocus()
    await user.tab()
    expect(nav().getByRole('button', { name: 'Projects' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(nav().getByRole('button', { name: 'Projects' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
  })

  it('collapse toggle works with Enter and Space', async () => {
    const user = userEvent.setup()
    render(<App />)
    screen.getByRole('button', { name: 'Collapse sidebar' }).focus()
    await user.keyboard('{Enter}')
    const expand = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expand.focus()
    await user.keyboard(' ')
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('mobile drawer opens with Enter, focuses the first item, closes with Escape and restores focus', async () => {
    const user = userEvent.setup()
    render(<App />)
    const menu = screen.getByRole('button', { name: 'Open navigation menu' })
    menu.focus()
    await user.keyboard('{Enter}')
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    expect(nav().getByRole('button', { name: 'Command Center' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
  })
})

describe('keyboard: Network Builder forms', () => {
  it('adds a person using only the keyboard (type, Enter)', async () => {
    const user = userEvent.setup()
    render(<NetworkBuilderPage />)
    const before = useNetworkStore.getState().original.people.length
    screen.getByLabelText('Name', { selector: '#new-person-name' }).focus()
    await user.keyboard('Keyboard Kim{Enter}')
    const after = useNetworkStore.getState().original.people
    expect(after).toHaveLength(before + 1)
    expect(after.some((p) => p.name === 'Keyboard Kim')).toBe(true)
  })

  it('adds a connection using only the keyboard (focus selects, Enter on the button)', async () => {
    const user = userEvent.setup()
    render(<NetworkBuilderPage />)
    const people = useNetworkStore.getState().original.people
    const before = useNetworkStore.getState().original.connections.length
    // Find an ordered pair with no existing directed connection.
    const conns = useNetworkStore.getState().original.connections
    const a = people[0]
    const b = people.find((p) => p.id !== a.id && !conns.some((c) => c.from === a.id && c.to === p.id))!
    // jsdom has no native <select> keyboard handling, so options are chosen via selectOptions
    // after reaching each control with Tab.
    const from = screen.getByLabelText('From', { selector: '#conn-from' })
    from.focus()
    await user.selectOptions(from, a.id)
    await user.tab()
    const to = screen.getByLabelText('To', { selector: '#conn-to' })
    expect(to).toHaveFocus()
    await user.selectOptions(to, b.id)
    await user.tab()
    await user.selectOptions(screen.getByLabelText('Channel', { selector: '#conn-channel' }), 'Email')
    await user.tab() // backup checkbox
    expect(screen.getByLabelText('Backup link')).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.getByLabelText('Backup link')).toBeChecked()
    await user.tab()
    const add = screen.getByRole('button', { name: 'Add connection' })
    expect(add).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(useNetworkStore.getState().original.connections).toHaveLength(before + 1)
  })
})

describe('keyboard: Ghost Scan', () => {
  it('failure toggles flip with Space and Enter', async () => {
    const user = userEvent.setup()
    render(<GhostScanPage />)
    const sms = screen.getByRole('button', { name: /^SMS working/ })
    sms.focus()
    await user.keyboard(' ')
    expect(useNetworkStore.getState().failures.failedChannels).toContain('SMS')
    const failed = screen.getByRole('button', { name: /^SMS failed/ })
    expect(failed).toHaveAttribute('aria-pressed', 'true')
    failed.focus()
    await user.keyboard('{Enter}')
    expect(useNetworkStore.getState().failures.failedChannels).not.toContain('SMS')

    const person = useNetworkStore.getState().original.people[0]
    const pBtn = screen.getByRole('button', { name: new RegExp(`^${person.name}\s*$`) })
    pBtn.focus()
    await user.keyboard(' ')
    expect(useNetworkStore.getState().failures.unavailablePersonIds).toContain(person.id)
  })
})

describe('keyboard: Revival Engine', () => {
  it('budget input, Apply, Undo and Reset are operable by keyboard', async () => {
    const user = userEvent.setup()
    useNetworkStore.getState().toggleChannelFailure('SMS')
    render(<RevivalEnginePage />)
    const before = structuredClone(useNetworkStore.getState().original)

    const budget = screen.getByLabelText('Backup link budget', { selector: '#budget' })
    budget.focus()
    await user.keyboard('{Control>}a{/Control}4')
    expect(useNetworkStore.getState().backupBudget).toBe(4)
    // jsdom does not implement the spinner arrows, so the + button is the keyboard step control.
    const inc = screen.getByRole('button', { name: 'Increase budget' })
    inc.focus()
    await user.keyboard('{Enter}')
    expect(useNetworkStore.getState().backupBudget).toBe(5)

    const apply = screen.getByRole('button', { name: 'Apply recommendations' })
    apply.focus()
    await user.keyboard('{Enter}')
    expect(useNetworkStore.getState().original).not.toEqual(before)

    const undo = screen.getByRole('button', { name: 'Undo' })
    undo.focus()
    await user.keyboard(' ')
    expect(useNetworkStore.getState().original).toEqual(before)

    screen.getByRole('button', { name: 'Apply recommendations' }).focus()
    await user.keyboard('{Enter}')
    const reset = screen.getByRole('button', { name: 'Reset' })
    reset.focus()
    await user.keyboard('{Enter}')
    expect(useNetworkStore.getState().original).toEqual(before)
  })
})

describe('keyboard: Drill', () => {
  it('Start, Next and Back work by keyboard and focus follows the step heading', async () => {
    const user = userEvent.setup()
    render(<DrillPage />)
    screen.getAllByRole('button', { name: 'Start drill' })[0].focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: /Step 1 of 5/ })).toHaveFocus()
    await user.tab() // Back is disabled, so focus moves on to Next after the heading's following controls
    const next = screen.getByRole('button', { name: 'Next' })
    next.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: /Step 2 of 5/ })).toHaveFocus()
    const back = screen.getByRole('button', { name: 'Back' })
    back.focus()
    await user.keyboard(' ')
    expect(screen.getByRole('heading', { name: /Step 1 of 5/ })).toBeInTheDocument()
  })
})

describe('keyboard: Last Signal Kit', () => {
  it('print button is operable by keyboard and calls window.print', async () => {
    const user = userEvent.setup()
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    render(<LastSignalKitPage />)
    const btn = screen.getByRole('button', { name: 'Print / Save as PDF' })
    await user.tab()
    expect(btn).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(print).toHaveBeenCalledTimes(2)
  })
})

describe('focus visibility', () => {
  it('index.css has a global :focus-visible outline of at least 2px', () => {
    expect(css).toMatch(/:focus-visible[^{]*\{[^}]*outline:\s*([2-9]|\d{2,})px solid #A78BFA/)
    expect(css).toMatch(/outline-offset:\s*[1-9]\d*px/)
  })

  it('no source file removes the outline without a focus-visible replacement', () => {
    const files = import.meta.glob('../../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    const offenders = new Set<string>()
    for (const [path, text] of Object.entries(files)) {
      for (const line of text.split('\n')) {
        if (/(^|[\s"'])(focus:)?outline-none/.test(line) && !/focus-visible:ring/.test(line) && !/focusRing/.test(line)) {
          offenders.add(path.replace(/^.*src\//, ''))
        }
      }
    }
    // Only programmatic-focus targets (tabIndex=-1: <main>, drill step heading) may drop the outline.
    expect([...offenders].sort()).toEqual(['components/layout/AppShell.tsx', 'components/simulation/DrillPanel.tsx'])
  })
})
