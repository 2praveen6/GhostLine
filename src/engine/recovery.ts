import type { TelephoneTree, RecoveryPlan } from '@/types'
import { computeReachability } from './reachability'

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Structural deep-clone of a TelephoneTree.
 * Produces new top-level object, new arrays, and new person/link objects so
 * that mutations on the clone never touch the original.
 */
function deepCloneTree(tree: TelephoneTree): TelephoneTree {
  return {
    ...tree,
    persons: tree.persons.map((p) => ({ ...p, position: { ...p.position } })),
    links: tree.links.map((l) => ({ ...l })),
    backupCandidateIds: [...tree.backupCandidateIds],
  }
}

/**
 * Activate a link inside `tree` (in-place mutation of the working copy only).
 * Sets `failed = false` and `isBackup = false` on the matching link.
 * Returns true when the link was found, false otherwise.
 */
function activateLink(tree: TelephoneTree, linkId: string): boolean {
  const link = tree.links.find((l) => l.id === linkId)
  if (!link) return false
  link.failed = false
  link.isBackup = false
  return true
}

/**
 * Revert a link activation (in-place mutation of the working copy only).
 * Restores the link to its previous `failed` and `isBackup` state.
 */
function revertLink(
  tree: TelephoneTree,
  linkId: string,
  prevFailed: boolean,
  prevIsBackup: boolean
): void {
  const link = tree.links.find((l) => l.id === linkId)
  if (!link) return
  link.failed = prevFailed
  link.isBackup = prevIsBackup
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Greedy backup-link recovery algorithm.
 *
 * Maintains a working copy of `simulatedTree`. Each iteration (up to `budget`):
 *   1. For each remaining candidate (sorted lexicographically for tie-break),
 *      temporarily activate the link in the working copy, compute the marginal
 *      reachability gain, then revert.
 *   2. Pick the candidate with the highest gain; break ties lexicographically
 *      by link id (ascending).
 *   3. If the best gain is ≤ 0, stop and set `reason = "no improvement available"`.
 *   4. Otherwise permanently activate that link, record the step, remove the
 *      candidate from the pool, and advance to the next iteration.
 *
 * Correctness properties:
 *   CP-5A: every step.linkId ∈ candidateIds
 *   CP-5B: steps.length ≤ budget
 *   CP-5C: projectedReachability ≥ pre-recovery reachability
 *   CP-5D: deterministic — same inputs always produce the same plan
 *
 * @param simulatedTree  The tree with failures already applied (not mutated).
 * @param sources        Set of source person IDs used by `computeReachability`.
 * @param candidateIds   Link IDs approved by the user for backup activation.
 * @param budget         Maximum number of links to activate (0 → empty plan).
 */
export function computeRecoveryPlan(
  simulatedTree: TelephoneTree,
  sources: Set<string>,
  candidateIds: string[],
  budget: number
): RecoveryPlan {
  // CP-5B: budget = 0 → return immediately
  if (budget <= 0) {
    return {
      steps: [],
      projectedReachability: computeReachability(simulatedTree, sources),
      reason: null,
    }
  }

  // Deep-clone so we never mutate the caller's tree
  const working = deepCloneTree(simulatedTree)

  // Compute baseline reachability on the working copy
  let currentReachability = computeReachability(working, sources)

  // Remaining candidates as a mutable set; sorted array rebuilt each iteration
  const remaining = new Set<string>(candidateIds)

  const steps: { linkId: string; marginalGain: number }[] = []
  let reason: string | null = null

  for (let i = 0; i < budget; i++) {
    if (remaining.size === 0) break

    // Sort remaining candidates lexicographically for deterministic tie-breaking
    const sortedCandidates = [...remaining].sort()

    let bestGain = 0
    let bestId: string | null = null

    for (const id of sortedCandidates) {
      // Snapshot current state before temporary activation
      const link = working.links.find((l) => l.id === id)
      if (!link) {
        // Candidate id refers to a link not present in the tree — skip
        remaining.delete(id)
        continue
      }
      const prevFailed = link.failed
      const prevIsBackup = link.isBackup

      // Temporarily activate
      activateLink(working, id)
      const gain = computeReachability(working, sources) - currentReachability
      // Revert
      revertLink(working, id, prevFailed, prevIsBackup)

      // Best gain with lexicographic tie-break (sortedCandidates already ordered,
      // so the first candidate with gain > bestGain wins; a tie is never better)
      if (gain > bestGain) {
        bestGain = gain
        bestId = id
      }
    }

    // No candidate improves reachability
    if (bestId === null || bestGain <= 0) {
      reason = 'no improvement available'
      break
    }

    // Permanently activate the best candidate
    activateLink(working, bestId)
    steps.push({ linkId: bestId, marginalGain: bestGain })
    currentReachability = computeReachability(working, sources)
    remaining.delete(bestId)
  }

  return {
    steps,
    projectedReachability: currentReachability,
    // reason is null when at least one step was taken (plan is non-empty)
    reason: steps.length === 0 ? (reason ?? 'no improvement available') : null,
  }
}
