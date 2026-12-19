import { expect, it } from 'vitest'
import { dataCut, placesCredit, riotNotice } from '@/lib/text/notices'

it('names the app in the Riot notice', () => {
  expect(riotNotice('Draftbook')).toMatch(/^Draftbook isn't endorsed by Riot Games/)
})

it('credits the player places with the source and the date the API gives', () => {
  expect(
    placesCredit({ source: 'Leaguepedia, CC BY-SA 3.0', fetched: '2026-12-01', players: {} }),
  ).toBe('Player countries: Leaguepedia, CC BY-SA 3.0, as of 2026-12-01.')
})

it('states the data cut with its game and team counts, or that no data is loaded', () => {
  const cut = {
    status: 'ok',
    data_cut: 'LCK - Split 3 2026',
    played: 12345,
    teams: 44,
    export_version: '71',
  } as const
  expect(dataCut(cut)).toBe('Data up to LCK Split 3 2026: 12,345 games, 44 teams.')
  expect(dataCut({ ...cut, status: 'no_data' })).toBe('No data loaded.')
})
