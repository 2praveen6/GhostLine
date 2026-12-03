import type { ChannelType, FailureScenario, LabeledScenario, Network } from '@/types'

export const CHANNEL_LIST: readonly ChannelType[] = ['Phone', 'SMS', 'Email', 'Radio']

export const CURRENT_KEY = 'current'

/** Builds the selectable scenario list: current, channel outages, then person outages. */
export function buildScenarioOptions(
  network: Network,
  currentFailures: FailureScenario,
): LabeledScenario[] {
  const options: LabeledScenario[] = [
    { id: CURRENT_KEY, label: 'Current Ghost Scan failures', failures: currentFailures },
  ]
  for (const c of CHANNEL_LIST) {
    options.push({
      id: `channel:${c}`,
      label: `${c} outage`,
      failures: { unavailablePersonIds: [], failedChannels: [c], failedConnectionIds: [] },
    })
  }
  for (const p of network.people) {
    if (!p.available) continue
    options.push({
      id: `person:${p.id}`,
      label: `${p.name} unavailable`,
      failures: { unavailablePersonIds: [p.id], failedChannels: [], failedConnectionIds: [] },
    })
  }
  return options
}

/** Selected options in option order; unknown keys are ignored. */
export function pickScenarios(
  options: readonly LabeledScenario[],
  keys: readonly string[],
): LabeledScenario[] {
  const wanted = new Set(keys)
  return options.filter((o) => wanted.has(o.id))
}
