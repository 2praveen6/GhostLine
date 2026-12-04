import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DrillPage } from '@/pages/DrillPage'
import { useDrillStore } from '@/store/drillStore'
import { getDrill, runDrill } from '@/engine/drills'
import { formatPercent } from '@/utils/format'

beforeEach(() => useDrillStore.getState().exit())
afterEach(cleanup)

const heading = (re: RegExp) => screen.getByRole('heading', { name: re })

describe('Drill page', () => {
  it('shows three drill cards with people counts', () => {
    render(<DrillPage />)
    expect(screen.getAllByRole('button', { name: 'Start drill' })).toHaveLength(3)
    expect(screen.getByText(/10 people/)).toBeInTheDocument()
    expect(screen.getByText(/40 people/)).toBeInTheDocument()
  })

  it('walks all five steps, shows report numbers in debrief, supports Back and Exit', async () => {
    const user = userEvent.setup()
    render(<DrillPage />)
    await user.click(screen.getAllByRole('button', { name: 'Start drill' })[0])
    const report = runDrill(getDrill('key-relay-unavailable')!, 2)

    expect(heading(/Step 1 of 5: Brief/)).toHaveFocus()
    expect(screen.getByText('Brief', { selector: 'li' })).toHaveAttribute('aria-current', 'step')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Step 2 of 5: Failure/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Step 3 of 5: Diagnose/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Step 4 of 5: Revive/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Step 5 of 5: Debrief/)).toBeInTheDocument()

    const rows = screen.getAllByRole('row')
    const text = rows.map((r) => r.textContent ?? '').join('|')
    expect(text).toContain(`Baseline${formatPercent(report.debrief.baseline)}`)
    expect(text).toContain(`After failure${formatPercent(report.debrief.afterFailure)}`)
    expect(text).toContain(`After recovery${formatPercent(report.debrief.recovered)}`)
    expect(screen.getByText(/Not a guarantee of real-world delivery/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(heading(/Step 4 of 5: Revive/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Exit' }))
    expect(screen.getAllByRole('button', { name: 'Start drill' })).toHaveLength(3)
  })

  it('diagnose step reports a checked guess', async () => {
    const user = userEvent.setup()
    render(<DrillPage />)
    await user.click(screen.getAllByRole('button', { name: 'Start drill' })[1])
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByRole('status')).toHaveTextContent(/Missed:/)
  })
})
