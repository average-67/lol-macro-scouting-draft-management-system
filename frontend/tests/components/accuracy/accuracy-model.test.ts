import { describe, expect, it } from 'vitest'
import { AccuracyResult, type AccuracyRow } from '@/api/generated'
import { sampleText } from '@/lib/text/verdict'
import { counted, recordReason, tally } from '@/components/accuracy/accuracy-model'

const row = (result: AccuracyResult, ours: AccuracyRow['ours'] = null, guess = ours) =>
  ({
    kind: 'pick_in_list',
    result,
    better: false,
    ours,
    guess,
    sample: null,
    sample_unit: null,
  }) as AccuracyRow

describe('accuracy model', () => {
  it('tallies by result', () => {
    const rows = [
      row(AccuracyResult.holds_up),
      row(AccuracyResult.record_only),
      row(AccuracyResult.record_only),
      row(AccuracyResult.too_few_games),
    ]
    expect(tally(rows)).toEqual({ held: 1, record: 2, tooFew: 1, total: 4 })
  })
  it('rate tests are not counted', () => {
    expect(counted(row(AccuracyResult.record_only))).toBe(false)
  })
  it('a rate test says what it scored', () => {
    expect(sampleText({ sample: 1664, sample_unit: 'games' })).toBe('1,664 games')
    expect(sampleText({ sample: 171, sample_unit: 'pairs' })).toBe("171 pairs of a player's events")
    expect(sampleText({ sample: null, sample_unit: null })).toBe('')
  })
  it('record reason is plain words', () => {
    expect(recordReason()).toBe('Earlier games did not predict later ones.')
  })
})
