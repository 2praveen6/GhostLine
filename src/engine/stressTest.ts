import type { TelephoneTree, StressTestEntry } from '@/types'
import { computeReachability } from './reachability'

// ─── Stress test ──────────────────────────────────────────────────────────────

/**
 * For each non-failed, non-Source person, simulate their removal from the tree
 * and measure the resulting Reachability drop.
 *
 * Algorithm:
 *   1. Compute baseline = computeReachability(tree, sources).
 *   2. For each eligible person p:
 *      a. Create a shallow-enough clone that marks only p as failed.
 *      b. Compute reachabilityWithout = computeReachability(clone, sources).
 *      c. criticalityScore = baseline − reachabilityWithout.
 *   3. Sort descending by criticalityScore; ties broken by personId ascending
 *      (lexicographic).
 *
 * Returns [] when no eligible persons exist (R4.4).
 * Runs against the TelephoneTree directly, not a SimulatedTree (R4.2).
 *
 * CP-4A: every score ≥ 0  (removing a person never raises reachability)
 * CP-4B: every score ≤ baseline  (drop cannot exceed the full reachability)
 */
export function runStressTest(tree: TelephoneTree, sources: Set<string>): StressTestEntry[] {
  // Eligible persons: non-failed and not in the source set
  const eligible = tree.persons.filter(
    (p) => !p.failed && !sources.has(p.id)
  )

  if (eligible.length === 0) return []

  const baseline = computeReachability(tree, sources)

  const entries: StressTestEntry[] = eligible.map((person) => {
    // Clone only the persons array, marking this person as failed.
    // Links, backupCandidateIds, and other top-level fields are shared by
    // reference — engine functions treat them as read-only, so this is safe.
    const clonedPersons = tree.persons.map((p) =>
      p.id === person.id ? { ...p, failed: true } : p
    )
    const clone: TelephoneTree = { ...tree, persons: clonedPersons }

    const reachabilityWithout = computeReachability(clone, sources)

    // CP-4A: clamp to 0 to handle floating-point rounding artefacts
    const criticalityScore = Math.max(0, baseline - reachabilityWithout)

    return {
      personId: person.id,
      label: person.label,
      criticalityScore,
    }
  })

  // Sort descending by score; ascending lexicographic tie-break on personId
  entries.sort((a, b) => {
    if (b.criticalityScore !== a.criticalityScore) {
      return b.criticalityScore - a.criticalityScore
    }
    return a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0
  })

  return entries
}
