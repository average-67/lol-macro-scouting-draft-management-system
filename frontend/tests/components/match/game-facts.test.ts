import { expect, it } from 'vitest'
import type { OneGameOut, Take } from '@/api/generated'
import {
  deathsOf,
  goldText,
  groupTakes,
  brokenBy,
  playerAt,
  takeName,
} from '@/components/match/game-facts'

const take = (t: number, who: Take['who'], kind: Take['kind'], more: Partial<Take> = {}): Take => ({
  t,
  who,
  kind,
  lane: null,
  dragon: null,
  name: null,
  ...more,
})

it('names what was taken', () => {
  expect(takeName(take(1, 'team', 'dragon', { dragon: 'elder' }))).toBe('Elder dragon')
  expect(takeName(take(1, 'team', 'tower', { lane: 'mid' }))).toBe('Mid turret')
  expect(takeName(take(1, 'team', 'tower'))).toBe('Base turret')
  expect(goldText(-1250)).toBe('−1.3k')
  expect(goldText(0)).toBe('0.0k')
})

it('joins takes of one team that follow each other', () => {
  const takes = [
    take(100, 'team', 'grubs'),
    take(130, 'opponent', 'grubs'),
    take(150, 'team', 'grubs'),
    take(300, 'team', 'grubs'),
  ]
  expect(groupTakes(takes, 60).map((g) => [g.who, g.from, g.to, g.takes.length])).toEqual([
    ['team', 100, 150, 2],
    ['opponent', 130, 130, 1],
    ['team', 300, 300, 1],
  ])
})

it('says what broke a building: turrets from the outside, inhibitors come back', () => {
  const takes = [
    take(600, 'team', 'tower', { lane: 'top' }),
    take(700, 'opponent', 'tower', { lane: 'top' }),
    take(900, 'team', 'inhibitor', { lane: 'mid' }),
  ]
  const one = { takes, side: 'red' as const, won: true, length_s: 2000 }
  const spot = { u: 0, v: 0, side: 'blue' as const }
  const outer = { ...spot, kind: 'turret' as const, id: 'top1' }
  expect(brokenBy(outer, one, 599)).toBeUndefined()
  expect(brokenBy(outer, one, 600)?.t).toBe(600)
  expect(brokenBy({ ...outer, id: 'top2' }, one, 800)).toBeUndefined()
  const inhibitor = { ...spot, kind: 'inhibitor' as const, id: 'mid' }
  expect(brokenBy(inhibitor, one, 950)?.t).toBe(900)
  expect(brokenBy(inhibitor, one, 1200)).toBeUndefined()
  const nexus = { ...spot, kind: 'nexus' as const }
  expect(brokenBy(nexus, one, 1999)).toBeUndefined()
  expect(brokenBy(nexus, one, 2000)?.who).toBe('team')
  expect(brokenBy({ ...nexus, side: 'red' }, one, 2000)).toBeUndefined()
})

it('counts a player up to the second and keeps the dead off the map until back', () => {
  const kill = (t: number, who: string, killer: string | null, victim: string, more = {}) => ({
    t,
    who,
    killer,
    victim,
    assists: [] as string[],
    back_s: null,
    ...more,
  })
  const one = {
    fights: [
      kill(200, 'opponent', null, 'a'),
      kill(210, 'team', 'a', 'b', { assists: ['c'] }),
      kill(900, 'opponent', 'b', 'a', { back_s: 40 }),
    ],
    levels: [{ t: 100, who: 'team', name: 'a', level: 3 }],
    items: [{ t: 950, who: 'team', name: 'a', item: 'Boots', icon: 1 }],
  } as unknown as OneGameOut
  expect(deathsOf(one, 'team', 'a', [{ t: 195 }, { t: 225 }])).toEqual([
    [200, 225],
    [900, 940],
  ])
  expect(playerAt(one, 'team', 'a', 910)).toMatchObject({
    kills: 1,
    deaths: 2,
    assists: 0,
    level: 3,
    items: [],
    back: 30,
  })
  expect(playerAt(one, 'team', 'c', 910)).toMatchObject({ assists: 1, level: 1, back: undefined })
})
