import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { PersonNodeBody } from '@/components/graph/PersonNode'
import type { GraphStatus } from '@/types'

afterEach(cleanup)

const cases: Array<[GraphStatus, string]> = [
  ['coordinator', 'Source'],
  ['reached', 'Reached'],
  ['isolated', 'Isolated'],
  ['unavailable', 'Unavailable'],
]

describe('PersonNodeBody', () => {
  for (const [status, text] of cases) {
    it(`renders aria-label and status text for ${status}`, () => {
      render(<PersonNodeBody name="Ana" role="member" status={status} />)
      expect(screen.getByLabelText(`Ana, member, ${text.toLowerCase()}`)).toBeInTheDocument()
      expect(screen.getByText(text, { exact: false })).toBeInTheDocument()
      expect(screen.getByText('member')).toBeInTheDocument()
    })
  }
})
