import { expect, it } from 'vitest'
import { dropTeam, pageSearch, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'

it('keeps only the keys a page names and reads an empty window as none', () => {
  const read = pageSearch('window', 'side')
  expect(read({ window: '', side: 'blue', vs: 'b', team: 'x' })).toEqual({
    window: undefined,
    side: 'blue',
  })
  expect(read({ window: 2026, side: 'green' })).toEqual({ window: '2026', side: undefined })
})

it('reads the game in the series as a whole number over 0', () => {
  const read = pageSearch('game')
  expect(read({ game: '3' })).toEqual({ game: 3 })
  expect(read({ game: 9 })).toEqual({ game: 9 })
  expect(read({ game: 1.5 })).toEqual({ game: undefined })
  expect(read({ game: '' })).toEqual({ game: undefined })
})

it('gives each page its own keys, and Start the default ones', () => {
  const all = { window: 'all', vs: 'b', side: 'red', game: '2', gone: 'Ahri' }
  expect(searchFor(undefined, all)).toEqual({ window: 'all', vs: 'b', side: 'red', game: 2 })
  expect(searchFor('draft', all)).toEqual({ window: 'all', vs: 'b' })
  expect(searchFor('players', all)).toEqual({ window: 'all', side: 'red', game: 2 })
  expect(searchFor('economy', all)).toEqual({ window: 'all', side: 'red' })
  expect(searchFor('champions', { ...all, pick: 'Ahri' })).toEqual({ window: 'all', pick: 'Ahri' })
  expect(searchFor('items', all)).toEqual({ window: 'all' })
  expect(searchFor('jungle', all)).toEqual({ window: 'all' })
  expect(searchFor('objectives', all)).toEqual({ window: 'all', side: 'red' })
  expect(searchFor('maps', all)).toEqual({ window: 'all', side: 'red' })
  expect(searchFor('report', all)).toEqual({ window: 'all', vs: 'b' })
  expect(searchFor('matchup', all)).toEqual({ window: 'all', vs: 'b', gone: 'Ahri' })
})

it('keeps the map controls in the URL, and drops defaults and unknown values', () => {
  expect(
    searchFor('maps', { kind: 'kills', side: 'blue', view: 'difference', phase: 'mid' }),
  ).toEqual({ kind: 'kills', side: 'blue', view: 'difference', phase: 'mid' })
  expect(searchFor('maps', { kind: 'wards', side: 'all', view: 'density', phase: 'x' })).toEqual({})
  expect(searchFor('maps', { kind: 'gold', view: 1, phase: 'toString' })).toEqual({})
})

it('keeps an opponent that drafts itself and the open view on Draft, and the past series on the forecast page', () => {
  const all = { vs: 'b', auto: 'true', show: 'lanes', series: 's1' }
  expect(searchFor('draft', all)).toEqual({ vs: 'b', auto: true, show: 'lanes' })
  expect(searchFor('draft', { auto: 'no' })).toEqual({})
  expect(searchFor('forecast', all)).toEqual({ vs: 'b', series: 's1' })
})

it('keeps the league card of Champions and the tab of a match, numbers too', () => {
  const all = { league: 'LCS', patch: 26.9, match: 'k', game: 2, tab: 'calls' }
  expect(searchFor('champions', all)).toEqual({ league: 'LCS', patch: '26.9' })
  expect(searchFor('match', all)).toEqual({ match: 'k', game: 2, tab: 'calls' })
})

it('drops team from an old query', () => {
  expect(dropTeam({ team: 'a', window: 'all' })).toEqual({ window: 'all' })
})

it('reads the team of an old query, and none when it is empty or not text', () => {
  expect(teamOf({ team: 'a', window: 'all' })).toBe('a')
  expect(teamOf({ team: '' })).toBeUndefined()
  expect(teamOf({ team: 3 })).toBeUndefined()
  expect(teamOf({})).toBeUndefined()
})

it('turns opponent into vs on Start, Draft board, Head to head and Match report and drops it elsewhere', () => {
  expect(renameOpponent('matchup', { opponent: 'b', window: 'all' })).toEqual({
    window: 'all',
    vs: 'b',
  })
  expect(renameOpponent(undefined, { opponent: 'b' })).toEqual({ vs: 'b' })
  expect(renameOpponent('draft', { opponent: 'b' })).toEqual({ vs: 'b' })
  expect(renameOpponent('report', { opponent: 'b' })).toEqual({ vs: 'b' })
  expect(renameOpponent('players', { opponent: 'b', window: 'all' })).toEqual({ window: 'all' })
  expect(renameOpponent('draft', { opponent: 'b', vs: 'c' })).toEqual({ vs: 'c' })
})

it('reads the picked champion as text and drops it on pages that do not name it', () => {
  expect(pageSearch('pick')({ pick: 'Ahri', window: 'w' })).toEqual({ pick: 'Ahri' })
  expect(pageSearch('pick')({ pick: 3 })).toEqual({ pick: undefined })
  expect(searchFor('draft', { pick: 'Ahri' })).not.toHaveProperty('pick')
})
