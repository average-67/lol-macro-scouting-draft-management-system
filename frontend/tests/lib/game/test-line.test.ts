import { expect, it } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { testOf } from '@/components/accuracy/accuracy-copy'
import { testUnit } from '@/lib/game/test-line'

it('counts a test in the unit that the accuracy page names', () => {
  const kinds = Object.values(AccuracyKind).filter((kind) => testUnit({ kind }))
  expect(kinds).toContain('ban_in_list')
  for (const kind of kinds) expect(testUnit({ kind })).toBe(testOf(kind).on)
  expect(testUnit({ kind: 'habit.light_buy' })).toBeUndefined()
})
