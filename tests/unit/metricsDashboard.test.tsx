import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MetricsDashboard } from '@/components/metrics/MetricsDashboard'
import type { MetricsDashboardProps } from '@/components/metrics/MetricsDashboard'

afterEach(cleanup)

const base: MetricsDashboardProps = {
  baselineReachability: 0.5,
  recoveredReachability: 0.75,
  newlyReachedNames: ['Ana', 'Ben'],
  averageBaseline: 0.4,
  averageRecovered: 0.6,
  worstBaseline: 0.25,
  worstRecovered: 0.5,
  worstScenarioLabel: 'SMS outage',
  stopReasonText: 'Stopped: the link budget was used up.',
}

const valueOf = (label: string): string =>
  screen.getByText(label, { selector: 'dt' }).parentElement!.querySelector('dd')!.textContent ?? ''

describe('MetricsDashboard', () => {
  it('renders the supplied values, delta, names and status', () => {
    render(<MetricsDashboard {...base} />)
    expect(valueOf('Baseline reachability')).toBe('50.0%')
    expect(valueOf('Recovered reachability')).toBe('75.0%')
    expect(valueOf('Average resilience')).toBe('40.0% → 60.0%')
    expect(valueOf('Worst case')).toBe('25.0% → 50.0%')
    expect(screen.getByText('+25.0 percentage points')).toBeInTheDocument()
    expect(screen.getByText('Worst scenario: SMS outage')).toBeInTheDocument()
    expect(screen.getByText('Ana, Ben')).toBeInTheDocument()
    expect(screen.getByText('Stopped: the link budget was used up.')).toBeInTheDocument()
  })

  it('shows N/A and no delta when either reachability is null', () => {
    render(<MetricsDashboard {...base} baselineReachability={null} recoveredReachability={null} newlyReachedNames={[]} />)
    expect(valueOf('Baseline reachability')).toBe('N/A')
    expect(valueOf('Recovered reachability')).toBe('N/A')
    expect(screen.queryByText(/percentage points/)).toBeNull()
    expect(screen.getByText('None')).toBeInTheDocument()
  })

  it('omits the delta when only one value is null', () => {
    render(<MetricsDashboard {...base} baselineReachability={null} />)
    expect(screen.queryByText(/percentage points/)).toBeNull()
  })

  it('shows a zero delta when values are equal', () => {
    render(<MetricsDashboard {...base} recoveredReachability={0.5} />)
    expect(screen.getByText('0.0 percentage points')).toBeInTheDocument()
  })
})
