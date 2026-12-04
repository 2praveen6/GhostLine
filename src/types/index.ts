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

export interface CriticalitySplit {
  coordinators: CriticalMember[]
  members: CriticalMember[]
  allCoordinatorsLost: {
    activeCoordinatorIds: string[]
    /** Null means N/A (no eligible members). */
    reachabilityWithout: number | null
    /** Eligible members that cannot be reached once every active coordinator is unavailable. */
    membersLost: number
    eligibleCount: number
  }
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

// ─── Last Signal Kit ──────────────────────────────────────────────────────────

export interface SignalKitRoute {
  personId: string
  name: string
  depth: number
  contactedBy: string[]
  channels: ChannelType[]
}

export interface SignalKitBackup {
  id: string
  fromName: string
  toName: string
  channel: ChannelType
  recommended: boolean
}

export interface SignalKitScenarioResult {
  label: string
  baselineReachability: number | null
  recoveredReachability: number | null
  unrecoverable: string[]
}

export interface SignalKit {
  title: string
  generatedAt: string
  coordinators: Array<{ id: string; name: string; available: boolean }>
  routes: SignalKitRoute[]
  unreachedAtBaseline: string[]
  approvedBackups: SignalKitBackup[]
  resilience: {
    baselineReachability: number | null
    recoveredReachability: number | null
    averageBaseline: number | null
    averageRecovered: number | null
    worstBaseline: number | null
    worstRecovered: number | null
    worstScenarioLabel: string | null
    scenarios: SignalKitScenarioResult[]
  }
  criticalMembers: CriticalMember[]
  limitations: string[]
}

// ─── Notifications ────────────────────────────────────────────────────────────

export interface Notification {
  id: string
  message: string
  severity: 'error' | 'warning' | 'info'
  timestamp: number
}

// ─── Projects and export files ────────────────────────────────────────────────

export interface Project {
  id: string
  name: string
  network: Network
  failures: FailureScenario
  backupBudget: number
  createdAt: string
  updatedAt: string
}

export interface ProjectData {
  name: string
  network: Network
  failures: FailureScenario
  backupBudget: number
}

export interface ExportFile {
  format: 'ghostline-network'
  version: 1
  exportedAt: string
  project: ProjectData
}

export type ProjectSummary = Pick<Project, 'id' | 'name' | 'updatedAt'>

// ─── Guided drills ────────────────────────────────────────────────────────────

export type DrillStep = 'brief' | 'failure' | 'diagnose' | 'revive' | 'debrief'

export interface DrillDefinition {
  id: string
  title: string
  scenarioId: string
  intro: string
  failure: {
    description: string
    /** Deterministically derives the failure from the network using engine output. */
    pick: (network: Network) => FailureScenario
  }
}

export interface NamedMember {
  id: string
  name: string
}

export interface DrillReviveStep {
  connectionId: string
  fromName: string
  toName: string
  channel: ChannelType
  gain: number
  newlyReached: NamedMember[]
}

export interface DrillReport {
  drillId: string
  title: string
  intro: string
  scenarioId: string
  scenarioName: string
  failureDescription: string
  /** Set when the failure pick produced nothing and EMPTY_FAILURES was used. */
  failureNote: string | null
  failures: FailureScenario
  /** Fresh copy of the sample network (never the user's project network). */
  network: Network
  brief: {
    peopleCount: number
    coordinatorCount: number
    eligibleCount: number
    baselineReachability: number | null
    baselineDepth: number | null
  }
  failureDetail: {
    unavailable: NamedMember[]
    failedChannels: ChannelType[]
  }
  diagnosis: {
    isolated: NamedMember[]
    lostMembers: NamedMember[]
    depthBefore: number | null
    depthAfter: number | null
    reachabilityAfter: number | null
    topCritical: CriticalMember[]
  }
  revive: {
    budget: number
    steps: DrillReviveStep[]
    recoveredReachability: number | null
    unrecoverable: NamedMember[]
    stopReason: RecoveryPlan['stopReason']
  }
  debrief: {
    baseline: number | null
    afterFailure: number | null
    recovered: number | null
    membersRestored: NamedMember[]
    membersStillUnreached: NamedMember[]
  }
}

export interface DiagnosisCheck {
  correct: string[]
  missed: string[]
  wrong: string[]
}

// ─── Graph visualization ──────────────────────────────────────────────────────

export type GraphStatus = 'coordinator' | 'reached' | 'isolated' | 'unavailable'

export interface GraphStatusResult {
  statusById: Record<string, GraphStatus>
  failedConnectionIds: string[]
  activeBackupIds: string[]
}
