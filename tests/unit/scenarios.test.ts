import { describe, expect, it } from 'vitest'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { validateNetwork } from '@/engine/validation'
import { NetworkSchema } from '@/schemas'

const EXPECTED_COUNTS = [10, 20, 40]

describe('sample scenarios', () => {
  it('exposes three scenarios', () => {
    expect(SAMPLE_SCENARIOS).toHaveLength(3)
  })

  SAMPLE_SCENARIOS.forEach((s, idx) => {
    describe(s.name, () => {
      it('has the expected number of people', () => {
        expect(s.build().people).toHaveLength(EXPECTED_COUNTS[idx])
      })

      it('passes engine validation and schema parsing', () => {
        const net = s.build()
        expect(validateNetwork(net).valid).toBe(true)
        expect(NetworkSchema.safeParse(net).success).toBe(true)
      })

      it('has a coordinator and at least one backup connection', () => {
        const net = s.build()
        expect(net.people.some((p) => p.role === 'coordinator')).toBe(true)
        expect(net.connections.some((c) => c.isBackup)).toBe(true)
      })

      it('is deterministic', () => {
        expect(JSON.stringify(s.build())).toBe(JSON.stringify(s.build()))
      })

      it('returns independent objects', () => {
        const a = s.build()
        const b = s.build()
        expect(a).not.toBe(b)
        a.people[0].name = 'Changed'
        a.connections.pop()
        expect(b.people[0].name).not.toBe('Changed')
        expect(s.build().connections).toHaveLength(b.connections.length)
      })
    })
  })
})
