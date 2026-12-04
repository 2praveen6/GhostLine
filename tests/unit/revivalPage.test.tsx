import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { RevivalEnginePage } from '@/pages/RevivalEnginePage'
import { useNetworkStore } from '@/store/networkStore'
import { buildScenarioOptions, pickScenarios } from '@/store/revivalScenarios'
import { computeRecoveryPlan } from '@/engine/recovery'
import { formatPercent } from '@/utils/format'
import type { Network } from '@/types'

const valueOf = (label: string): string =>
  screen.getByText(label, { selector: 'dt' }).parentElement!.querySelector('dd')!.textContent ?? ''

function enginePlan() {
  const s = useNetworkStore.getState()
  const options = buildScenarioOptions(s.original, s.failures)
  return computeRecoveryPlan(s.original, pickScenarios(options, s.selectedScenarioKeys), s.backupBudget)
}

beforeEach(() => {
  cleanup()
  const s = useNetworkStore.getState()
  s.loadScenario('small-school')
  s.clearFailures()
  s.setScenarioKeys(['current'])
  s.setBackupBudget(3)
})
afterEach(cleanup)

describe('RevivalEnginePage', () => {
  it('shows the engine plan values after a failure', () => {
    useNetworkStore.getState().toggleChannelFailure('SMS')
    render(<RevivalEnginePage />)
    const plan = enginePlan()
    const first = plan.outcomes[0]
    expect(valueOf('Baseline reachability')).toBe(formatPercent(first.baselineReachability))
    expect(valueOf('Recovered reachability')).toBe(formatPercent(first.recoveredReachability))
    expect(valueOf('Average resilience')).toBe(
      `${formatPercent(plan.baseline.average)} → ${formatPercent(plan.recovered.average)}`,
    )
    expect(valueOf('Worst case')).toBe(
      `${formatPercent(plan.baseline.worst)} → ${formatPercent(plan.recovered.worst)}`,
    )
    expect(screen.getByRole('heading', { name: 'Original' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'With recommended backups' })).toBeInTheDocument()
  })

  it('Apply then Undo restores the original network; Reset restores base', () => {
    useNetworkStore.getState().toggleChannelFailure('SMS')
    render(<RevivalEnginePage />)
    const before: Network = structuredClone(useNetworkStore.getState().original)
    expect(enginePlan().steps.length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Apply recommendations' }))
    expect(useNetworkStore.getState().original).not.toEqual(before)

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(useNetworkStore.getState().original).toEqual(before)

    fireEvent.click(screen.getByRole('button', { name: 'Apply recommendations' }))
    expect(useNetworkStore.getState().original).not.toEqual(before)
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(useNetworkStore.getState().original).toEqual(before)
    expect(useNetworkStore.getState().revivalBase).toBeNull()
  })

  it('shows the impossible-recovery callout for an unreachable member with no backups', () => {
    const net: Network = {
      id: 'n',
      name: 'Tiny',
      people: [
        { id: 'a', name: 'Ana', role: 'coordinator', available: true, position: { x: 0, y: 0 } },
        { id: 'b', name: 'Ben', role: 'member', available: true, position: { x: 100, y: 0 } },
        { id: 'c', name: 'Cy', role: 'member', available: true, position: { x: 200, y: 0 } },
      ],
      connections: [{ id: 'c-1', from: 'a', to: 'b', channel: 'Phone', isBackup: false }],
    }
    useNetworkStore.setState({ original: net })
    render(<RevivalEnginePage />)
    expect(
      screen.getByText(
        /Recovery impossible for 1 member in Current Ghost Scan failures: no permitted backup link reaches them\./,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/Mark additional backup links in Network Builder/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply recommendations' })).toBeDisabled()
  })
})
