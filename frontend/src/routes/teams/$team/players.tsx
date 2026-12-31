import { createFileRoute } from '@tanstack/react-router'
import { usePlayers } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Body } from '@/components/players/players-body'
import { EmptyState } from '@/components/shared/layout/section'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { unitCount } from '@/lib/text/units'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch(...PAGE_KEYS.players),
  component: Players,
})

function Players() {
  const { team } = Route.useParams()
  const { window, side, game } = Route.useSearch()
  const navigate = Route.useNavigate()
  const q = usePlayers(team, { window: window ?? WindowKind.all, side, game_number: game })
  const p = ok(q.data)
  return (
    <>
      <PageHead
        answer={p}
        filters={['window', 'side', 'game']}
        sub="Choose a player to see what they play and how."
      />
      <Status pending={q.isPending} res={q.data} />
      {p && p.players.every((pl) => pl.champions.every((c) => c.games.count === 0)) ? (
        <EmptyState
          what="No champion on record for this cut"
          why={`No player has a champion in ${unitCount(p.games)}${game !== undefined ? ` at game ${game} of a series` : ''}${side ? ` on ${side} side` : ''}.`}
          remove={[
            ...(game !== undefined
              ? [
                  {
                    label: `Remove Game in series: ${game}`,
                    run: () => navigate({ search: (s) => ({ ...s, game: undefined }) }),
                  },
                ]
              : []),
            ...(side
              ? [
                  {
                    label: `Remove Side: ${side === 'blue' ? 'Blue' : 'Red'}`,
                    run: () => navigate({ search: (s) => ({ ...s, side: undefined }) }),
                  },
                ]
              : []),
            {
              label: 'Show all games',
              run: () => navigate({ search: (s) => ({ ...s, window: 'all' }) }),
            },
          ]}
        />
      ) : (
        p && <Body players={p} />
      )}
    </>
  )
}
