import { expect, test } from 'vitest'
import { tileOf } from '@/lib/game/head-art'

test('the large square picture is asked for by the name Data Dragon stores it under', () => {
  expect(tileOf('Aatrox')).toMatch(/tiles\/Aatrox_0\.jpg$/)
  expect(tileOf('Fiddlesticks')).toMatch(/tiles\/FiddleSticks_0\.jpg$/)
})
