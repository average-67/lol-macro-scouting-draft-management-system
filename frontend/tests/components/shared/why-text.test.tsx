import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { type Share, type Why, WhyCode } from '@/api/generated'
import { moreWhy, whyTip, WhyText } from '@/components/shared/why-text'
import { tipText } from '@/lib/stats/tip'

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

const LEAGUE: Why = { code: 'league_bans_phase', phase: 1, rate }
const TEAM: Why = { code: 'team_bans_phase', phase: 1, rate: { count: 3, total: 12 } }
const PICKS: Why = { code: 'player_plays', subject: 'Quid', rate: { count: 3, total: 12 } }
const EARLIER: Why = { code: 'team_banned_series' }

describe('whyTip', () => {
  it('says the first reason with the league beside it, and all the others', () => {
    expect(tipText(whyTip({ champion: 'Ahri', why: [TEAM, LEAGUE, EARLIER] }))).toBe(
      'Ahri\nThis team bans it in phase 1\n25%, 3/12 games\nLeague: 53%, 8/15 games\nThis team banned it earlier in the series',
    )
  })
  it('puts the bans of the league beside bans only', () => {
    expect(tipText(whyTip({ champion: 'Ahri', why: [PICKS, LEAGUE] }))).toBe(
      'Ahri\nQuid plays it\n25%, 3/12 games\nBanned in phase 1: league 53%, 8/15 games',
    )
  })
  it('gives a league reason to the trophy', () => {
    expect(tipText(whyTip({ champion: 'Ahri', why: [LEAGUE] }))).toBe(
      'Ahri\nBanned in phase 1\nLeague: 53%, 8/15 games',
    )
  })
  it('stands on a reason without a count, and on none', () => {
    expect(tipText(whyTip({ champion: 'Ahri', why: [EARLIER] }))).toBe(
      'Ahri\nThis team banned it earlier in the series',
    )
    expect(tipText(whyTip({ champion: 'Ahri', why: [] }))).toBe('Ahri')
  })
})

it('keeps the printed reasons for the keyboard', () => {
  const card = moreWhy({ champion: 'Ahri', why: [TEAM, LEAGUE] }, [TEAM])
  expect(tipText(card)).toBe('Ahri\nBanned in phase 1\nLeague: 53%, 8/15 games')
  expect(card.parts?.map((r) => r.name)).toEqual(['This team bans it in phase 1'])
})
