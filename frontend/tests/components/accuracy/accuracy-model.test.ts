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
  it('rate tests are not counted and show no fake counts', () => {
    const r = row(AccuracyResult.record_only)
    expect(counted(r)).toBe(false)
    expect(recordReason(r)).toBe('Rate test: no hit count')
  })
  it('record reason carries x of n for both', () => {
    const r = row(AccuracyResult.record_only, { count: 3, total: 10 }, { count: 4, total: 10 })
    expect(recordReason(r)).toBe('Ours 3 of 10 tries, plain guess 4 of 10 tries: no better')
  })
})
