import type { RecoveryPlan } from '@/types'

export const STOP_REASON_TEXT: Record<RecoveryPlan['stopReason'], string> = {
  BUDGET_EXHAUSTED: 'Stopped: the link budget was used up.',
  NO_IMPROVEMENT: 'Stopped: no remaining permitted backup link improves reachability.',
  NO_CANDIDATES: 'No permitted backup links are available for the selected scenarios.',
  ZERO_BUDGET: 'The link budget is zero, so no links were recommended.',
  NO_SCENARIOS: 'No scenario is selected.',
}
