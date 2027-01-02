import { describe, expect, it } from 'vitest'
import {
  callsOf,
  shown,
  tabOfKind,
  tally,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import type { AccuracyRow } from '@/lib/stats/shapes'
import { sampleText } from '@/lib/text/verdict'

const row = (result: AccuracyRow['result'], ours: AccuracyRow['ours'] = null): AccuracyRow =>
  ({
    kind: 'pick_in_list',
    result,
    better: result === 'holds_up',
    use: 'call',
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
    expect(verdictOf(row('holds_up', { count: 5, total: 10 })).text).toBe(
      'A little better than a guess',
    )
    expect(verdictOf(row('record_only', { count: 5, total: 10 })).text).toBe('Same as a guess')
    const up = { ...row('record_only', { count: 8, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(up).text).toBe('Better, but not proven')
    const worse = { ...row('record_only', { count: 1, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(worse).text).toBe('Worse than a guess')
  })
  it('words a small gain as small, also when the lower number is the better one', () => {
    const near = { ...row('holds_up', { count: 51, total: 100 }), guess: { count: 50, total: 100 } }
    expect(verdictOf(near)).toEqual({ text: 'A little better than a guess', good: true })
    const lower = { ...near, guess: { count: 52, total: 100 } }
    expect(verdictOf(lower).text).toBe('A little better than a guess')
  })
  it('counts only calls', () => {
    expect(tally([row('holds_up'), { ...row('record_only'), use: 'history' }]).total).toBe(1)
  })
  it('calls a test without a count proven or not proven', () => {
    expect(verdictOf(row('holds_up')).text).toBe('Better than a guess')
    expect(verdictOf(row('record_only')).text).toBe('Not proven')
  })
  it('puts the calls that beat a guess first', () => {
    expect(callsOf([row('record_only'), row('holds_up')]).map((r) => r.better)).toEqual([
      true,
      false,
    ])
  })
  it('gives a count the unit of what was counted', () => {
    const gold = { ...row('holds_up'), sample: 458, sample_unit: 'games' as const }
    expect(unitOf(gold, 'games of one team')).toBe('games')
    expect(unitOf({ ...gold, sample_unit: 'pairs' }, 'picks')).toBe("pairs of a player's events")
    expect(unitOf(row('holds_up', { count: 1, total: 2 }), 'picks')).toBe('picks')
  })
  it('names the sample of a rate test', () => {
    expect(sampleText({ sample: 1664, sample_unit: 'games' })).toBe('1,664 games')
    expect(sampleText({ sample: 171, sample_unit: 'pairs' })).toBe("171 pairs of a player's events")
    expect(sampleText({ sample: null, sample_unit: null })).toBe('')
  })
})
