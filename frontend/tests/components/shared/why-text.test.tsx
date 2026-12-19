import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NoteCode, type Rate, WhyCode } from '@/api/generated'
import { noteText } from '@/components/shared/note-text'
import { WhyText } from '@/components/shared/why-text'

const rate = { x: 8, n: 15, unit: 'games', low: null, high: null, thin: false } as Rate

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

describe('noteText', () => {
  const values = {
    first_season: 2025,
    last_season: 2026,
    r_below: 0.1,
    season: 2025,
    from_month: 7,
    to_month: 12,
  }

  it.each(Object.values(NoteCode))('words %s', (code) => {
    const words = noteText({ code, values })
    expect(words.trim()).not.toBe('')
    expect(words).not.toMatch(/undefined|NaN|\br\b/)
  })
})
