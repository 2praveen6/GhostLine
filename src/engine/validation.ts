import type { Network, ValidationIssue, ValidationResult } from '@/types'

export function validateNetwork(network: Network): ValidationResult {
  const issues: ValidationIssue[] = []

  const personIds = new Set<string>()
  for (const p of network.people) {
    if (personIds.has(p.id)) {
      issues.push({
        code: 'DUPLICATE_PERSON_ID',
        message: `Duplicate person id "${p.id}"`,
        id: p.id,
      })
    }
    personIds.add(p.id)
  }

  const connIds = new Set<string>()
  const edges = new Set<string>()
  for (const c of network.connections) {
    if (connIds.has(c.id)) {
      issues.push({
        code: 'DUPLICATE_CONNECTION_ID',
        message: `Duplicate connection id "${c.id}"`,
        id: c.id,
      })
    }
    connIds.add(c.id)

    let endpointsOk = true
    for (const end of [c.from, c.to]) {
      if (!personIds.has(end)) {
        endpointsOk = false
        issues.push({
          code: 'MISSING_ENDPOINT',
          message: `Connection "${c.id}" references missing person "${end}"`,
          id: c.id,
        })
      }
    }

    if (c.from === c.to) {
      issues.push({
        code: 'SELF_LOOP',
        message: `Connection "${c.id}" connects "${c.from}" to itself`,
        id: c.id,
      })
      continue
    }

    if (endpointsOk) {
      const key = JSON.stringify([c.from, c.to])
      if (edges.has(key)) {
        issues.push({
          code: 'DUPLICATE_EDGE',
          message: `Duplicate connection from "${c.from}" to "${c.to}"`,
          id: c.id,
        })
      }
      edges.add(key)
    }
  }

  return { valid: issues.length === 0, issues }
}
