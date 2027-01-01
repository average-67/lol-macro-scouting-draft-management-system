import { describe, expect, it } from 'vitest'
import type { ActionIn } from '@/api/generated'
import {
  addAction,
  callOf,
  type Game,
  goneOf,
  isFinished,
  KIND,
  newGame,
  newSeries,
  nextGame,
  openComfort,
  openSeat,
  poolColumns,
  poolEffect,
  type Roles,
  SEATS,
  seatsOf,
  teamAt,
  undo,
  undoOurs,
} from '@/lib/draft/series'

const step = (g: Game, seq: number, champion: string | null = `C${seq}`): ActionIn => ({
  kind: KIND(seq),
  team: teamAt(g, seq),
  champion,
})

const play = (games: Game[], steps: number) => {
  let out = games
  for (let i = 0; i < steps; i += 1) {
    const g = out[out.length - 1]
    out = addAction(out, step(g, g.actions.length + 1, `G${out.length}C${g.actions.length + 1}`))
  }
  return out
}

describe('series steps', () => {
  it('names a pick as on stage, by the side and not by who picks first', () => {
    const calls = (g: Game) => [7, 8, 9, 10, 11, 12, 17, 18, 19, 20].map((seq) => callOf(g, seq))
    const order = 'B1 R1 R2 B2 B3 R3 R4 B4 B5 R5'
    expect(calls(newGame('us', 'them')).join(' ')).toBe(order)
    const red = calls(newGame('us', 'them', 'them')).join(' ')
    expect(red).toBe(order.replace(/[BR]/g, (c) => (c === 'B' ? 'R' : 'B')))
  })

  it('undo at 0 actions reopens the previous game and clears its winner', () => {
    const won = [{ ...play(newSeries('us', 'them'), 20)[0], winner: 'them' }]
    const two = nextGame(won)
    expect(two).toHaveLength(2)
    const back = undo(two)
    expect(back).toHaveLength(1)
    expect(back[0].winner).toBeNull()
    expect(back[0].actions).toHaveLength(20)
    expect(undo(back)[0].actions).toHaveLength(19)
    expect(undo(won)[0]).toMatchObject({ winner: null, actions: { length: 19 } })
  })

  it('undoOurs takes back our last step and what the other team answered it with', () => {
    const step = (team: string): ActionIn => ({ kind: 'ban', team, champion: 'Vi' })
    const game = { ...newGame('us', 'them'), actions: ['us', 'them', 'us', 'them'].map(step) }
    const [back] = undoOurs([game], 'us')
    expect(back.actions.map((a) => a.team)).toEqual(['us', 'them'])
    const theirs = { ...newGame('them', 'us'), actions: [step('them')] }
    expect(undoOurs([theirs], 'us')[0].actions).toEqual([])
  })

  it('undo on an empty first game changes nothing', () => {
    const fresh = newSeries('us', 'them')
    expect(undo(fresh)).toEqual(fresh)
  })

  it('starting the next game swaps sides and gives first_pick to the loser', () => {
    const won = [{ ...play(newSeries('us', 'them'), 20)[0], winner: 'them' }]
    expect(nextGame(won)[1]).toEqual({
      blue: 'them',
      red: 'us',
      first_pick: 'us',
      actions: [],
      winner: null,
    })
    const usWon = [{ ...won[0], winner: 'us' }]
    expect(nextGame(usWon)[1].first_pick).toBe('them')
  })

  it('no next game without a winner', () => {
    const drafted = play(newSeries('us', 'them'), 20)
    expect(nextGame(drafted)).toBe(drafted)
  })

  it('a null champion (a missed ban) is accepted', () => {
    const g = newGame('us', 'them')
    const out = addAction([g], step(g, 1, null))
    expect(out[0].actions).toEqual([{ kind: 'ban', team: 'us', champion: null }])
  })

  it('20 actions mark the game finished', () => {
    expect(isFinished(play(newSeries('us', 'them'), 19)[0])).toBe(false)
    expect(isFinished(play(newSeries('us', 'them'), 20)[0])).toBe(true)
  })

  it('follows the tournament order with the first pick on side A', () => {
    const g = newGame('us', 'them', 'them')
    expect([1, 2, 7, 8, 9, 13, 17, 18].map((s) => teamAt(g, s))).toEqual([
      'them',
      'us',
      'them',
      'us',
      'us',
      'us',
      'us',
      'them',
    ])
    expect([1, 6, 7, 12, 13, 16, 17, 20].map(KIND)).toEqual([
      'ban',
      'ban',
      'pick',
      'pick',
      'ban',
      'ban',
      'pick',
      'pick',
    ])
  })
})

describe('the pool and the picker', () => {
  it('locks the picks of finished games going into the next ones', () => {
    const won = [{ ...play(newSeries('us', 'them'), 20)[0], winner: 'us' }]
    const cols = poolColumns(nextGame(won), 3, 156)
    expect(cols.map((c) => c.going.length)).toEqual([0, 10, 10])
    expect(cols.map((c) => [c.reached, c.ready, c.done])).toEqual([
      [true, true, true],
      [true, true, false],
      [false, false, false],
    ])
    expect(cols[1].open).toBe(146)
  })

  it('says how far a pick shrinks the pool, and nothing in the last game', () => {
    const games = play(newSeries('us', 'them'), 8)
    expect(poolEffect(156, 0, games, 3)).toEqual({ open: 154, after: 153, later: 2 })
    expect(poolEffect(156, 0, games, 1)).toBeNull()
  })

  it('gives each champion that cannot be taken its reason', () => {
    const done = { ...play(newSeries('us', 'them'), 20)[0], winner: 'them' }
    const gone = goneOf(play(nextGame([done]), 7))
    expect(gone.get('G1C7')).toBe('Locked by Fearless')
    expect(gone.has('G1C1')).toBe(false)
    expect(gone.get('G2C1')).toBe('Banned this game')
    expect(gone.get('G2C7')).toBe('Picked this game')
  })

  it('seats each pick by its role, and one without a free role in the first seat left', () => {
    const [game] = play(newSeries('us', 'them'), 11)
    const roles: Roles = { '1|G1C7': 'mid', '1|G1C10': 'mid' }
    expect([...seatsOf(game, 'us', 1, roles)]).toEqual([
      ['mid', { champion: 'G1C7', seq: 7 }],
      ['top', { champion: 'G1C10', seq: 10 }],
      ['jungle', { champion: 'G1C11', seq: 11 }],
    ])
    expect(openSeat(new Set(['top', 'mid'] as const), ['mid', 'bot'])).toBe('bot')
    expect(openSeat(new Set(SEATS), ['mid'])).toBeUndefined()
  })
})

describe('series ledger helpers', () => {
  it('tables pool_by_game per team and prints the state', async () => {
    const { poolTables, seriesLine } = await import('@/lib/draft/series')
    const open = (count: number) => ({ count, total: 9 })
    const rows = [
      { game_number: 1, team: 'a', player: 'P', open: open(9) },
      { game_number: 2, team: 'a', player: 'P', open: open(7) },
    ]
    expect(poolTables(rows)).toEqual([
      { team: 'a', players: [{ player: 'P', games: { 1: open(9), 2: open(7) } }] },
    ])
    const state = { best_of: 3, game_number: 2, over: false, wins: { a: 1, b: 0 } }
    expect(seriesLine(state, (s) => s.toUpperCase())).toBe('Game 2/3: A 1, B 0')
    expect(seriesLine({ ...state, over: true }, (s) => s)).toBe('Series over, a 1, b 0')
  })
})

it('offers no comfort pick that is locked, banned or picked', () => {
  const player = { player: 'a', champions: ['Azir', 'Orianna'], denied: ['Azir', 'Ryze'] }
  expect(openComfort({ ...player, left: 2, instead: [] })).toEqual(['Orianna'])
})
