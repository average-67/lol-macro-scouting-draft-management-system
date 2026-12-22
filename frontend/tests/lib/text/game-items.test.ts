import { describe, expect, it } from 'vitest'
import type { HistoryOut } from '@/api/generated'
import { gameItems, markerText, withMarkers } from '@/lib/text/game-items'

const game = (game_number: number, won: boolean) => ({
  game_number,
  won,
  date: '2026-03-05',
})

describe('gameItems', () => {
  it('lists every game of every series with the opponent name', () => {
    const h = {
      matches: [{ key: 'k1', opponent: 'lyon', games: [game(1, true), game(2, false)] }],
    } as unknown as HistoryOut
    expect(gameItems(h, () => 'LYON')).toEqual([
      { id: 'k1:1', date: '2026-03-05', label: '5 Mar 2026 vs LYON, game 1, won' },
      { id: 'k1:2', date: '2026-03-05', label: '5 Mar 2026 vs LYON, game 2, lost' },
    ])
  })
})

const at = (id: string, date: string) => ({ id, label: id, date })
const labels = (l: { label: string }[]) => l.map((g) => g.label)
const patch = (date_key: string, value: string) => ({ kind: 'patch', date_key, value })

describe('markerText', () => {
  it('reads patch and roster changes', () => {
    expect(markerText(patch('2026-04-02', '26.3'))).toBe('patch 26.3 from here')
    expect(markerText({ kind: 'roster', date_key: '2026-04-02', value: 'Zven' })).toBe('new: Zven')
  })
})

describe('withMarkers', () => {
  const newest = [at('a', '2026-03-09'), at('b', '2026-03-05'), at('c', '2026-03-01')]

  it('newest first: the divider sits below the games from the change on', () => {
    expect(labels(withMarkers(newest, [patch('2026-03-05', '26.3')]))).toEqual([
      'a',
      'b',
      'patch 26.3 from here',
      'c',
    ])
  })

  it('oldest first: the divider sits above the games from the change on', () => {
    const oldest = [...newest].reverse()
    expect(labels(withMarkers(oldest, [patch('2026-03-05', '26.3')]))).toEqual([
      'c',
      'patch 26.3 from here',
      'b',
      'a',
    ])
  })

  it('stacks several changes on one day, in the given order', () => {
    const m = [
      patch('2026-03-05', '26.3'),
      { kind: 'roster', date_key: '2026-03-05', value: 'Zven' },
    ]
    expect(labels(withMarkers(newest, m))).toEqual([
      'a',
      'b',
      'patch 26.3 from here',
      'new: Zven',
      'c',
    ])
  })

  it('leaves out changes outside the listed dates', () => {
    expect(withMarkers(newest, [patch('2026-02-01', '26.1'), patch('2026-04-01', '26.4')])).toEqual(
      newest,
    )
  })
})
