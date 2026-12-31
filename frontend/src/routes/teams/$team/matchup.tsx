import { createFileRoute } from '@tanstack/react-router'
import { useMatchup } from '@/api/generated'
import { GonePicker } from '@/components/matchup/gone-picker'
import { MatchupBody } from '@/components/matchup/matchup-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { useOpponentOff } from '@/hooks/address/page-scope'
import { useTeamList } from '@/hooks/data/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch(...PAGE_KEYS.matchup),
  component: Matchup,
})

function Matchup() {
  const off = useOpponentOff('all')
  const { team } = Route.useParams()
  const { window = 'all', vs: opponent, gone } = Route.useSearch()
  const { name } = useTeamList()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window },
    { query: { enabled: !!opponent } },
  )
  const m = ok(q.data)
  return (
    <>
      <PageHead
        title={opponent ? `${name(team)} vs ${name(opponent)}` : undefined}
        sub="Both teams side by side: the bans aimed at each other and how they meet."
        answer={m}
        filters={opponent ? ['window'] : undefined}
      >
        {m && <GonePicker gone={gone ? gone.split(',') : []} />}
      </PageHead>
      {!opponent && <NeedOpponent off={off} verified={!!off} />}
      {opponent && <Status pending={q.isPending} res={q.data} />}
      {m && opponent && (
        <MatchupBody
          m={m}
          team={name(team)}
          opponent={name(opponent)}
          slugs={{ team, opponent }}
          window={window}
          gone={gone ? gone.split(',') : []}
        />
      )}
    </>
  )
}
