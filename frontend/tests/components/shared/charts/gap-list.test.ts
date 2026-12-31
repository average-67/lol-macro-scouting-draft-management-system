import { expect, it } from 'vitest'
import { gapWidths } from '@/components/shared/charts/gap-list'

it('draws gaps on one scale: part of the league, or plain when the league is 0', () => {
  expect(
    gapWidths([
      { value: 11, league: 10 },
      { value: 6, league: 5 },
    ]),
  ).toEqual([25, 50])
  expect(gapWidths([{ value: 101, league: 100 }])[0]).toBeCloseTo(5)
  expect(
    gapWidths(
      [
        { value: -100, league: 0 },
        { value: 50, league: 0 },
      ],
      200,
    ),
  ).toEqual([25, 12.5])
})
