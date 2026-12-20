import { describe, expect, it } from 'vitest'
import { AccuracyResult, type AccuracyRow } from '@/api/generated'
import { counted, recordReason, tally } from '@/components/accuracy/accuracy-model'

const row = (result: AccuracyResult, ours: AccuracyRow['ours'] = null, guess = ours) =>
  ({ kind: 'pick_in_list', result, better: false, ours, guess }) as AccuracyRow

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
  it('record reason is plain words', () => {
    expect(recordReason()).toBe('Earlier games did not predict later ones.')
  })
})
