import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import css from '../../src/index.css?raw'
import { PrintView } from '@/components/common/PrintView'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { buildSignalKit } from '@/engine/signalKit'
import { EMPTY_FAILURES } from '@/engine/failures'
import { buildScenarioOptions } from '@/store/revivalScenarios'

const net = SAMPLE_SCENARIOS[0].build()
const kit = buildSignalKit(net, EMPTY_FAILURES, 3, buildScenarioOptions(net, EMPTY_FAILURES).slice(0, 3), new Date())

describe('PrintView', () => {
  it('renders all section headings', () => {
    render(<PrintView kit={kit} />)
    for (const h of [
      'Coordinators',
      'Call-out routes',
      'Not reached in baseline',
      'Approved backup links',
      'Resilience results',
      'Critical members',
      'Simulation limitations',
    ]) {
      expect(screen.getByRole('heading', { name: h })).toBeInTheDocument()
    }
    expect(screen.getByText(/Simulation only/)).toBeInTheDocument()
    expect(screen.getByText(/Reviewed by/)).toBeInTheDocument()
  })

  it('shows coordinators, backups and limitations', () => {
    const { container } = render(<PrintView kit={kit} />)
    const text = container.textContent ?? ''
    for (const c of kit.coordinators) expect(text).toContain(c.name)
    for (const b of kit.approvedBackups) {
      expect(text).toContain(b.fromName)
      expect(text).toContain(b.toName)
    }
    for (const l of kit.limitations) expect(screen.getByText(l)).toBeInTheDocument()
  })

  it('keeps coordinators out of the printed critical members table', () => {
    render(<PrintView kit={kit} />)
    const coordinatorTable = screen.getByRole('heading', { name: 'Coordinators' }).closest('section')!
    const memberTable = screen.getByRole('heading', { name: 'Critical members' }).closest('section')!
    for (const coordinator of kit.coordinators) {
      expect(within(coordinatorTable).getByRole('cell', { name: coordinator.name })).toBeInTheDocument()
      expect(within(memberTable).queryByRole('cell', { name: coordinator.name })).toBeNull()
    }
    expect(within(memberTable).getAllByRole('row')).toHaveLength(6)
  })

  it('renders N/A for null values', () => {
    const nullKit = {
      ...kit,
      resilience: {
        ...kit.resilience,
        baselineReachability: null,
        recoveredReachability: null,
        averageBaseline: null,
        averageRecovered: null,
        worstBaseline: null,
        worstRecovered: null,
      },
    }
    render(<PrintView kit={nullKit} />)
    expect(screen.getAllByText('N/A').length).toBeGreaterThanOrEqual(6)
  })
})

describe('print CSS', () => {
  it('hides .no-print inside @media print', () => {
    const start = css.indexOf('@media print')
    expect(start).toBeGreaterThanOrEqual(0)
    const block = css.slice(start)
    expect(block).toMatch(/\.no-print[^{]*\{[^}]*display:\s*none/)
  })
})


