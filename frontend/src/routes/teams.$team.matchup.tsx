import { createFileRoute } from '@tanstack/react-router'
import { useMatchup } from '@/api/generated'
import { HistoryList } from '@/components/history/history-list'
import { MatchupBody } from '@/components/matchup/matchup-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, useVersus } from '@/components/teams/team-picker'
import { useOpponentOff } from '@/hooks/page-scope'
import { useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch(...PAGE_KEYS.matchup),
  component: Matchup,
})

function Matchup() {
  const off = useOpponentOff('all')
  const { team } = Route.useParams()
  const { window, vs: opponent, gone } = Route.useSearch()
  const { name } = useTeamList()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window: window ?? 'all' },
    { query: { enabled: !!opponent } },
  )
  const m = ok(q.data)
  const { missing, title } = useVersus()
  return (
    <>
      <PageHead
        title={title}
        sub="Both teams side by side: the bans aimed at each other and how they meet."
        answer={m}
        filters={opponent ? ['window'] : undefined}
        defaultWindow="all"
      />
      {missing && (
        <NotInData what="there is nothing to set side by side here. The match report still works without it." />
      )}
      {!opponent && !missing && (
        <NeedOpponent
          off={off}
          missing="If the opponent is not in the list, head to head has nothing to compare, but the match report still works."
        />
      )}
      {opponent && <Status pending={q.isPending} res={q.data} />}
      {m && opponent && (
        <MatchupBody
          m={m}
          team={name(team)}
          opponent={name(opponent)}
          slugs={{ team, opponent }}
          gone={gone ? gone.split(',') : []}
        />
      )}
      {m && opponent && (
        <HistoryList
          key={`${team} ${opponent} ${m.window.key}`}
          team={team}
          window={m.window.key}
          opponent={opponent}
          title="Past meetings"
        />
      )}
    </>
  )
}
