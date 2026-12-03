// ─── Channel ──────────────────────────────────────────────────────────────────

export type ChannelType = 'Phone' | 'SMS' | 'Email' | 'Radio'

// ─── Core graph primitives ────────────────────────────────────────────────────

export interface Person {
  id: string
  label: string
  failed: boolean
  isSource: boolean
  position: { x: number; y: number }
}

export interface Link {
  id: string
  source: string        // Person id
  target: string        // Person id
  channel: ChannelType
  failed: boolean
  isBackup: boolean
}

export interface TelephoneTree {
  id: string
  name: string
  persons: Person[]
  links: Link[]
  backupCandidateIds: string[]
  createdAt: string   // ISO-8601
  updatedAt: string   // ISO-8601
}

// ─── Scenarios ────────────────────────────────────────────────────────────────

export interface Scenario {
  id: string
  name: string
  description: string
  tree: TelephoneTree
  savedAt: string     // ISO-8601
}

// ─── Simulation ───────────────────────────────────────────────────────────────

export interface FailureLogEntry {
  entityId: string
  entityType: 'person' | 'link'
  timestamp: string   // ISO-8601
}

export interface SimulationResult {
  reachable: Set<string>
  isolated: string[]
  componentCount: number
  connectivity: number
  failureLog: FailureLogEntry[]
  metrics: TreeMetrics
}

export interface Failures {
  personIds: string[]
  linkIds: string[]
  channels: ChannelType[]
}

// ─── Metrics ─────────────────────────────────────────────────────────────────

export interface TreeMetrics {
  reachability: number
  personCount: number
  linkCount: number
  componentCount: number
  isolatedCount: number
  resilienceScore: number
}

// ─── Stress test ─────────────────────────────────────────────────────────────

export interface StressTestEntry {
  personId: string
  label: string
  criticalityScore: number
}

// ─── Recovery ────────────────────────────────────────────────────────────────

export interface RecoveryStep {
  linkId: string
  marginalGain: number
}

export interface RecoveryPlan {
  steps: RecoveryStep[]
  projectedReachability: number
  reason: string | null
}

// ─── Notifications ────────────────────────────────────────────────────────────

export interface Notification {
  id: string
  message: string
  severity: 'error' | 'warning' | 'info'
  timestamp: number
}
