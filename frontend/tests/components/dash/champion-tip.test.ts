import { expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { championCard } from '@/components/dash/widgets'

const player = (name: string, champion: string, count: number) =>
  ({ name, champions: [{ champion, games: { count, total: 40 } }] }) as Player

const FIVE = [
  player('Tactical', 'Corki', 1),
  player('Loki', 'Corki', 4),
  player('Vulcan', 'Nami', 9),
]

it('counts the games of everybody outside the five in a row of their own', () => {
  expect(championCard('Corki', 24, FIVE).rows).toEqual([
    { name: 'Loki', value: '4 games' },
    { name: 'Tactical', value: '1 game' },
    { name: 'Others', value: '19 games' },
  ])
  expect(championCard('Nami', 9, FIVE).rows).toEqual([{ name: 'Vulcan', value: '9 games' }])
  expect(championCard('Ezreal', 22, FIVE).rows).toEqual([])
})
