// ─── Core domain ──────────────────────────────────────────────────────────────

export type ChannelType = 'Phone' | 'SMS' | 'Email' | 'Radio'

export interface Person {
  id: string
  name: string
  role: 'coordinator' | 'member'
  available: boolean
  position: { x: number; y: number }
}

/** Directed connection from -> to. */
export interface Connection {
  id: string
  from: string
  to: string
  channel: ChannelType
  isBackup: boolean
}

export interface Network {
  id: string
  name: string
  people: Person[]
  connections: Connection[]
}

export interface FailureScenario {
  unavailablePersonIds: string[]
  failedChannels: ChannelType[]
  failedConnectionIds: string[]
}

// ─── Validation ───────────────────────────────────────────────────────────────

export interface ValidationIssue {
  code:
    | 'DUPLICATE_PERSON_ID'
    | 'DUPLICATE_CONNECTION_ID'
    | 'MISSING_ENDPOINT'
    | 'SELF_LOOP'
    | 'DUPLICATE_EDGE'
  message: string
  id: string
}

export interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

// ─── Reachability ─────────────────────────────────────────────────────────────

export interface ReachabilityResult {
  sources: string[]
  reached: string[]
  isolated: string[]
  depth: Record<string, number>
  eligibleCount: number
  reachedCount: number
  /** Fraction in [0, 1]; null means N/A (no eligible people). */
  reachability: number | null
}

export interface CriticalMember {
  personId: string
  name: string
  reachabilityWithout: number | null
  drop: number
  newlyIsolated: number
}

// ─── Recovery ─────────────────────────────────────────────────────────────────

export interface LabeledScenario {
  id: string
  label: string
  failures: FailureScenario
}

export type RejectionReason =
  | 'NOT_BACKUP'
  | 'UNKNOWN_CONNECTION'
  | 'SELF_LOOP'
  | 'MISSING_ENDPOINT'
  | 'DUPLICATE_OF_PRIMARY'
  | 'DUPLICATE_CANDIDATE'
  | 'NEVER_USABLE'

export interface RejectedCandidate {
  connectionId: string
  reason: RejectionReason
  message: string
}

export interface ScenarioOutcome {
  scenarioId: string
  label: string
  eligibleCount: number
  baselineReached: number
  recoveredReached: number
  baselineReachability: number | null
  recoveredReachability: number | null
  stillIsolated: string[]
  unrecoverable: string[]
}

export interface RecoveryStep {
  connectionId: string
  from: string
  to: string
  channel: ChannelType
  /** Additional members reached, summed over scenarios. */
  gain: number
  scenariosHelped: string[]
  newlyReachedByScenario: Record<string, string[]>
}

export interface ResilienceSummary {
  average: number | null
  worst: number | null
  worstScenarioId: string | null
}

export interface RecoveryPlan {
  budget: number
  steps: RecoveryStep[]
  rejected: RejectedCandidate[]
  feasibleCandidateIds: string[]
  outcomes: ScenarioOutcome[]
  baseline: ResilienceSummary
  recovered: ResilienceSummary
  stopReason:
    | 'BUDGET_EXHAUSTED'
    | 'NO_IMPROVEMENT'
    | 'NO_CANDIDATES'
    | 'ZERO_BUDGET'
    | 'NO_SCENARIOS'
}

// ─── Notifications ────────────────────────────────────────────────────────────

export interface Notification {
  id: string
  message: string
  severity: 'error' | 'warning' | 'info'
  timestamp: number
}
