import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { type Share, WhyCode } from '@/api/generated'
import { whyTip, WhyText } from '@/components/shared/why-text'

const rate: Share = { count: 8, total: 15 }

describe('WhyText', () => {
  it.each(Object.values(WhyCode))('words %s', (code) => {
    const words =
      render(<WhyText w={{ code, subject: 'Ahri', phase: null }} />).container.textContent ?? ''
    expect(words.trim()).not.toBe('')
    expect(words).not.toMatch(/undefined/)
    expect(
      render(<WhyText w={{ code, subject: 'Ahri', phase: 1, rate }} />).container.textContent,
    ).not.toMatch(/undefined/)
  })
})

describe('whyTip', () => {
  it('rows each reason, and draws a league one with the trophy', () => {
    const card = whyTip({
      champion: 'Ahri',
      why: [
        { code: 'league_bans_phase', phase: 1, rate },
        { code: 'team_bans_phase', phase: 1 },
      ],
    })
    expect(card.rows?.map((r) => [r.name, r.note])).toEqual([
      ['Banned in phase 1', 'league 8/15 games'],
      ['This team bans it in phase 1', undefined],
    ])
  })
})
