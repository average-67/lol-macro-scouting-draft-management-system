import { expect, test } from 'vitest'
import { BLOCKS } from '@/components/report/blocks'
import { reconcile, moveAcross, moveBy } from '@/lib/report/report-store'

test('stored order wins, new blocks follow in registry order, unknown ids drop', () => {
  const known = BLOCKS.map((b) => b.id)
  expect(reconcile(['plan', 'gone'], known, {})).toEqual(['plan', 'tendencies', 'lineup'])
})

test('reorder: blocks move by one and cross from cover to later pages', () => {
  expect(moveBy(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(moveBy(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
  expect(moveAcross({ cover: ['a', 'b'], later: ['c'] }, 'b', 1)).toEqual({
    cover: ['a'],
    later: ['b', 'c'],
  })
})
