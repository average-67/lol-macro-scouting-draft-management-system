import { expect, it } from 'vitest'
import type { Player, Trait } from '@/api/generated'
import { knownFor } from '@/components/players/known-for'

const games = (count: number, total: number) => ({ count, total })
const trait = (over: Partial<Trait>) =>
  ({
    trait: 'gold_diff_15',
    rank: 2,
    ranked: 20,
    value: 0,
    played: games(20, 20),
    ...over,
  }) as Trait
const player = (over: Partial<Player>) =>
  ({ played: games(20, 20), champions: [], traits: [], ...over }) as unknown as Player
const labels = (over: Partial<Player>) => knownFor(player(over)).map((k) => k.label)

it('names only the edges of a role, and only over enough games', () => {
  expect(
    labels({
      traits: [
        trait({}),
        trait({ trait: 'cs_per_min_15', rank: 19 }),
        trait({ trait: 'vision_per_min', rank: 10 }),
        trait({ trait: 'xp_diff_15', played: games(5, 5) }),
        trait({ trait: 'wards_cleared_per_min', rank: 1, ranked: 5 }),
      ],
    }),
  ).toEqual(['Wins lane gold', 'Farms little'])
})

it('names a second champion taken whenever it is open, and says when a player is new', () => {
  const pick = (champion: string, open: ReturnType<typeof games>) => ({
    champion,
    games: games(9, 20),
    won: games(5, 9),
    open_picked: open,
  })
  expect(
    labels({ rookie: true, champions: [pick('Ahri', games(9, 9)), pick('Azir', games(8, 12))] }),
  ).toEqual(['New to pro', 'Takes Azir when open'])
})
