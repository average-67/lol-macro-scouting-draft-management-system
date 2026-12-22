import { describe, expect, it } from 'vitest'
import { callsOf, shown, tabOfKind, tally, verdictOf } from '@/components/accuracy/accuracy-data'
import type { AccuracyRow } from '@/lib/stats/shapes'
import { sampleText } from '@/lib/text/verdict'

const row = (result: AccuracyRow['result'], ours: AccuracyRow['ours'] = null): AccuracyRow =>
  ({
    kind: 'pick_in_list',
    result,
    better: result === 'holds_up',
    ours,
    guess: ours,
  }) as AccuracyRow

describe('accuracy data', () => {
  it('puts a call on its tab', () => {
    expect(tabOfKind('ban_in_list')).toBe('draft')
    expect(tabOfKind('trait_gold_diff_15')).toBe('players')
    expect(tabOfKind('win_gate')).toBe('matchup')
  })
  it('hides untestable calls', () => {
    expect(shown(row('too_few_games'))).toBe(false)
    expect(shown(row('holds_up'))).toBe(true)
  })
  it('counts the calls better than a guess', () => {
    expect(tally([row('holds_up'), row('record_only'), row('record_only')])).toEqual({
      good: 1,
      total: 3,
    })
  })
  it('words the verdict', () => {
    expect(verdictOf(row('holds_up', { count: 5, total: 10 })).text).toBe('Better than a guess')
    expect(verdictOf(row('record_only', { count: 5, total: 10 })).text).toBe(
      'About the same as a guess',
    )
    const up = { ...row('record_only', { count: 8, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(up).text).toBe('Not clearly better than a guess')
    const worse = { ...row('record_only', { count: 1, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(worse).text).toBe('Worse than a guess')
  })
  it('calls a test without a count proven or not proven', () => {
    expect(verdictOf(row('holds_up')).text).toBe('Better than a guess')
    expect(verdictOf(row('record_only')).text).toBe('Not proven')
  })
  it('keeps a chance out of the calls', () => {
    const chance = { ...row('record_only'), kind: 'win_estimate' } as AccuracyRow
    expect(verdictOf(chance).text).toBe('A chance, not a call')
    expect(callsOf([chance, row('record_only'), row('holds_up')]).map((r) => r.better)).toEqual([
      true,
      false,
    ])
  })
  it('names the sample of a rate test', () => {
    expect(sampleText({ sample: 1664, sample_unit: 'games' })).toBe('1,664 games')
    expect(sampleText({ sample: 171, sample_unit: 'pairs' })).toBe("171 pairs of a player's events")
    expect(sampleText({ sample: null, sample_unit: null })).toBe('')
  })
})
