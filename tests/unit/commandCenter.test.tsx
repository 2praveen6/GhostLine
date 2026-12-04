import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '@/App'
import { useNetworkStore } from '@/store/networkStore'
import { useDemoStore } from '@/store/demoStore'
import { multiSourceBFS } from '@/engine/reachability'
import { formatPercent } from '@/utils/format'

function metric(label: string): string {
  const dt = screen.getByText(label, { selector: 'dt' })
  return dt.parentElement!.querySelector('dd')!.textContent ?? ''
}

beforeEach(() => {
  cleanup()
  localStorage.clear()
  useNetworkStore.getState().endDemo()
  useDemoStore.getState().exit()
  useNetworkStore.getState().loadScenario('small-school')
})

describe('Command Center', () => {
  it('snapshot cards equal engine values for the loaded network', () => {
    useNetworkStore.getState().loadScenario('district-mutual-aid')
    useNetworkStore.getState().toggleChannelFailure('SMS')
    render(<App />)
    const { original, failures } = useNetworkStore.getState()
    const r = multiSourceBFS(original, failures)
    expect(metric('People')).toBe(String(original.people.length))
    expect(metric('Coordinators')).toBe(String(original.people.filter((p) => p.role === 'coordinator').length))
    expect(metric('Connections')).toBe(String(original.connections.length))
    expect(metric('Reachability')).toBe(formatPercent(r.reachability))
    expect(metric('Isolated')).toBe(String(r.isolated.length))
    expect(metric('Backup links available')).toBe(String(original.connections.filter((c) => c.isBackup).length))
  })

  it('Try Live Demo loads College Department, opens Network Builder and shows the demo bar', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try Live Demo' }))
    expect(useNetworkStore.getState().selectedScenarioId).toBe('college-department')
    expect(useNetworkStore.getState().original.people).toHaveLength(20)
    expect(screen.getByRole('heading', { level: 1, name: 'Network Builder' })).toBeInTheDocument()
    const bar = screen.getByRole('region', { name: 'Guided demo' })
    expect(within(bar).getByText(/Step 1\/5/)).toBeInTheDocument()
  })

  it('demo step 2 action fails the SMS channel in the store', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try Live Demo' }))
    const bar = screen.getByRole('region', { name: 'Guided demo' })
    fireEvent.click(within(bar).getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ghost Scan' })).toBeInTheDocument()
    expect(useNetworkStore.getState().failures.failedChannels).not.toContain('SMS')
    fireEvent.click(within(bar).getByRole('button', { name: 'Simulate SMS outage' }))
    expect(useNetworkStore.getState().failures.failedChannels).toContain('SMS')
    expect(within(bar).queryByRole('button', { name: 'Simulate SMS outage' })).toBeNull()
  })

  it('demonstrates recovery even when Next starts the outage and restores the project on Finish', () => {
    useNetworkStore.getState().loadScenario('district-mutual-aid')
    useNetworkStore.getState().setBackupBudget(0)
    const project = useNetworkStore.getState().original
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try Live Demo' }))

    const guide = within(screen.getByRole('region', { name: 'Guided demo' }))
    fireEvent.click(guide.getByRole('button', { name: 'Next' }))
    fireEvent.click(guide.getByRole('button', { name: 'Next' }))
    expect(metric('Reachability')).toBe('44.4%')
    fireEvent.click(guide.getByRole('button', { name: 'Next' }))
    expect(metric('Baseline reachability')).toBe('44.4%')
    expect(metric('Recovered reachability')).toBe('83.3%')
    const apply = screen.getByRole('button', { name: 'Apply recommendations' })
    expect(apply).toBeEnabled()
    fireEvent.click(apply)
    expect(metric('Baseline reachability')).toBe('83.3%')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(metric('Baseline reachability')).toBe('44.4%')

    fireEvent.click(guide.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Last Signal Kit' })).toBeInTheDocument()
    fireEvent.click(guide.getByRole('button', { name: 'Finish' }))
    expect(screen.queryByRole('region', { name: 'Guided demo' })).not.toBeInTheDocument()
    expect(useNetworkStore.getState().original).toBe(project)
    expect(useNetworkStore.getState().backupBudget).toBe(0)
  })
})
