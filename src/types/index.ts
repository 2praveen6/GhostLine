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

// ─── Notifications ────────────────────────────────────────────────────────────

export interface Notification {
  id: string
  message: string
  severity: 'error' | 'warning' | 'info'
  timestamp: number
}
