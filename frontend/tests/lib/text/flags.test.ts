import { describe, expect, it } from 'vitest'
import { flagLabel, flagMeasure, repeatLabel } from '@/lib/text/flags'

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
    expect(flagLabel({ kind: 'after_win_red', subject: null })).toBe('Plays red after a win')
    expect(flagLabel({ kind: 'trait_gold_diff_15', subject: 'Faker' })).toBe(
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
  it('names a repeat', () => {
    expect(repeatLabel({ kind: 'first_pick', champion: 'Ahri' })).toBe('First-picks Ahri')
  })
})
