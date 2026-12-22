import { expect, it } from 'vitest'
import { measureText, shareText } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'
import { heldLine, versusLeague } from '@/lib/text/verdict'

it('reads a share as percent and x of n, never 0% for none', () => {
  expect(shareText({ count: 12, total: 20 })).toBe('60% (12 of 20 games)')
  expect(shareText({ count: 0, total: 0 })).toBe('none in this window')
  expect(measureText(1.94, 'per minute', { count: 18, total: 20 })).toBe(
    '1.9 per minute (18 of 20 games)',
  )
})

it('gives no verdict for a small sample', () => {
  expect(solid({ count: 3, total: 7 })).toBe(false)
  expect(versusLeague({ count: 3, total: 7 }, { count: 30, total: 100 })).toBeUndefined()
  expect(versusLeague({ count: 12, total: 20 }, { count: 30, total: 100 })).toContain('more often')
})

it('words a held line', () => {
  expect(heldLine({ ours: { count: 68, total: 100 }, guess: { count: 53, total: 100 } })).toBe(
    'held 68 of 100 on unseen games, guessing: 53',
  )
  expect(heldLine({ ours: null, guess: null })).toBe('')
})

it('a percentage has no space before its sign', () => {
  expect(measureText(19, '%', { count: 78, total: 78 }, 0)).toBe('19% (78 of 78 games)')
})
