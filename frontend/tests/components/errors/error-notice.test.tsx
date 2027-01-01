import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const navigate = vi.fn()
let search: Record<string, unknown> = {}
let matched: string | undefined

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useLocation: () => undefined,
  useMatch: ({ from }: { from: string }) => (from === matched ? {} : undefined),
  useNavigate: () => navigate,
  useParams: () => ({}),
  useRouter: () => ({}),
  useSearch: () => search,
}))
vi.mock('@/hooks/data/use-teams', async (orig) => ({
  ...(await orig<typeof import('@/hooks/data/use-teams')>()),
  useTeamList: () => ({ name: (slug: string) => ({ a: 'Alpha', b: 'Beta' })[slug] ?? slug }),
}))

const { ErrorNotice } = await import('@/components/errors/error-notice')

const show = (code: string, params: Record<string, string | number>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ErrorNotice code={code} params={params} />
    </QueryClientProvider>,
  )

beforeEach(() => {
  navigate.mockClear()
  matched = undefined
})

it('names the game in the series that emptied the answer and removes it', () => {
  search = { game: 5 }
  show('no_games_in_window', { team: 'a', game_number: 5 })
  expect(screen.getByText('No games for Game in series: 5.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Game in series: 5' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ game: undefined })
})

it('reads the opponent from vs and calls it the opponent on Head to head', () => {
  search = { vs: 'b' }
  matched = '/teams/$team/matchup'
  show('invalid_opponent', { team: 'b', reason: 'no_games_in_window' })
  expect(screen.getByText('Beta: It has no games in this window.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Beta as opponent' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ vs: undefined })
})

it('offers every game when the window is empty', () => {
  search = { window: '2026' }
  show('no_games_in_window', { team: 'a', window: '2026' })
  fireEvent.click(screen.getByRole('button', { name: 'Show all games' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ window: 'all' })
})

it('says the window has no in-game detail, whatever cut came with it', () => {
  search = { side: 'blue' }
  show('no_round_detail', {
    team: 'a',
    window: 'all',
    feature: 'objectives',
    side: 'blue',
  })
  expect(screen.getByText(/GRID gives only the results of these games/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Show all games' })).toBeTruthy()
})

it('offers all games alone when the chosen season has results only', () => {
  search = { side: 'blue', window: '2026' }
  show('no_round_detail', { team: 'a', side: 'blue', window: '2026' })
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Show all games'])
})
