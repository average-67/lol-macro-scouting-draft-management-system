import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { type Share, WhyCode } from '@/api/generated'
import { WhyText } from '@/components/shared/why-text'

const rate: Share = { count: 8, total: 15 }

describe('WhyText', () => {
  it.each(Object.values(WhyCode))('words %s', (code) => {
    const words =
      render(<WhyText w={{ code, subject: 'Ahri', phase: null, edge_gold: 120, n: 7 }} />).container
        .textContent ?? ''
    expect(words.trim()).not.toBe('')
    expect(words).not.toMatch(/undefined/)
    expect(
      render(<WhyText w={{ code, subject: 'Ahri', phase: 1, edge_gold: -80, rate }} />).container
        .textContent,
    ).not.toMatch(/undefined/)
  })
})
