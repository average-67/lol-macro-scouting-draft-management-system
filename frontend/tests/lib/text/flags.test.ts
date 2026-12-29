import { describe, expect, it } from 'vitest'
import type { Flag, Player } from '@/api/generated'
import {
  flagGap,
  flagLabel,
  flagLeague,
  flagMeasure,
  flagValue,
  playerCalls,
} from '@/lib/text/flags'

const base = {
  count: 9,
  total: 12,
  league: null,
  league_value: null,
  side: null,
  subject: null,
  value: null,
}

describe('flags text', () => {
  it('labels a count flag and a player measure', () => {
    const red: Flag = { ...base, kind: 'after_win_red' }
    expect(flagLabel(red)).toBe('Plays red after a win')
    expect(flagLabel({ ...red, league: { count: 80, total: 100 } })).toBe(
      'Plays red less often after a win',
    )
    expect(flagLabel({ ...base, kind: 'trait_gold_diff_15', subject: 'Faker' })).toBe(
      'Faker: Gold lead at 15:00',
    )
  })
  it('scales a share to percent and leaves a count flag alone', () => {
    const m = flagMeasure({ ...base, kind: 'trait_damage_share', value: 0.27, league_value: 0.21 })
    expect(m).toMatchObject({ value: 27, league: '21', unit: '%' })
    expect(flagMeasure({ ...base, kind: 'after_win_red' })).toBeUndefined()
  })
  it('never writes a league of -0', () => {
    const m = flagMeasure({ ...base, kind: 'trait_xp_diff_15', value: 150, league_value: -0.011 })
    expect(m?.league).toBe('0')
  })
  it('signs a lead and gives it no league number', () => {
    const lead: Flag = { ...base, kind: 'gd15', value: -312, league_value: 4 }
    expect([flagValue(lead), flagLeague(lead)]).toEqual(['-312', undefined])
    expect(flagValue({ ...lead, value: 1077 })).toBe('+1,077')
    expect(flagValue({ ...lead, value: -0.2 })).toBe('0')
  })
  it('writes a share and its league in percent, and measures the gap', () => {
    const share: Flag = { ...base, kind: 'trait_damage_share', value: 0.27, league_value: 0.18 }
    expect([flagValue(share), flagLeague(share)?.text]).toEqual(['27%', '18%'])
    expect(flagGap(share)).toBeCloseTo(0.5)
    const red: Flag = { ...base, kind: 'after_win_red', league: { count: 50, total: 100 } }
    expect([flagValue(red), flagLeague(red)?.text]).toEqual(['75%', '50%'])
    expect(flagLeague(red)?.versus).toEqual({ own: 75, league: 50, percent: true })
    expect(flagGap(red)).toBeCloseTo(0.25)
  })
  it('measures a rate by the numbers it shows, and sees no gap between two that read the same', () => {
    const wards: Flag = {
      ...base,
      kind: 'trait_wards_cleared_per_min',
      value: 0.378,
      league_value: 0.235,
    }
    expect(flagValue(wards)).toBe('0.38')
    expect(flagLeague(wards)?.versus).toEqual({ own: 0.38, league: 0.23, digits: 2 })
    expect(flagGap(wards)).toBeCloseTo(0.61)
    const damage: Flag = { ...base, kind: 'trait_damage_share', value: 0.018, league_value: 0.022 }
    expect(flagGap(damage)).toBe(0)
  })
  it('keeps one call per player, the rank nearest to an end, and puts those first', () => {
    const player = (name: string, ranks: Record<string, number>) =>
      ({
        name,
        traits: Object.entries(ranks).map(([kind, rank]) => ({ kind, rank, ranked: 50 })),
      }) as Player
    const call = (subject: string, kind: Flag['kind']): Flag => ({ ...base, kind, subject })
    const calls = playerCalls(
      [
        call('Bin', 'trait_cs_diff_10'),
        call('Faker', 'trait_gold_diff_10'),
        call('Faker', 'trait_gold_diff_20'),
      ],
      [
        player('Bin', { trait_cs_diff_10: 49 }),
        player('Faker', { trait_gold_diff_10: 9, trait_gold_diff_20: 1 }),
      ],
    )
    expect(calls.map((c) => `${c.flag.subject} ${c.flag.kind} ${c.trait?.rank}`)).toEqual([
      'Faker trait_gold_diff_20 1',
      'Bin trait_cs_diff_10 49',
    ])
  })
})
