import {
  type AccuracyRow,
  type Line,
  useChampions,
  useForecastRoute,
  useLines,
} from '@/api/generated'
import type { Call } from '@/components/shared/call-cards'
import { Hero } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { ChampionName, PlayerName } from '@/components/shared/names'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { useTeamList } from '@/hooks/use-teams'
import { planCalls } from '@/lib/draft/plan-calls'
import { splashOf } from '@/lib/game/head-art'
import { BANS_FIRST, teamTarget } from '@/lib/nav/nav'
import { once } from '@/lib/query/query'
import { ok } from '@/lib/query/api'
import { isSmall, numberOf, percentOf, rateText, shareText } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { stripes } from './stripes'
import { useUs } from './use-us'

const NAMED = 3

export const banLine = ({ champion, elsewhere }: Line) =>
  `They ban ${champion}${elsewhere ? `, against others in ${shareText(elsewhere)}` : ''}`

const listed = (names: string[]) => [names.slice(0, -1).join(', '), names.at(-1)].join(' and ')

type AnswerProps = { team: string; window: string; games: number }

/** The first thing on Start: what to do about this opponent, in one name and one sentence. */
export function Answer({ team, window, games }: AnswerProps) {
  const us = useUs(team)
  return us ? (
    <Plan key={`${team}|${us}`} them={team} us={us} window={window} games={games} />
  ) : null
}

/** How often a list like ours held the real ban, beside the plain guess. */
const oddsOf = (row?: AccuracyRow) => ({
  ...(row?.ours ? numberOf(row.ours, 'bans') : { value: '', sample: '' }),
  ...(row?.ours &&
    row.guess && {
      league: `plain guess ${rateText(row.guess)}`,
      versus: { own: percentOf(row.ours), league: percentOf(row.guess), percent: true },
    }),
})

/** The names of both first bans, and what they ban against us; `gone`: champions no longer free. */
export function usePlan(them: string, us: string, window: string, gone?: string[]) {
  const theirs = useForecastRoute(them, { opponent: us, gone })
  const ours = useForecastRoute(us, { opponent: them, gone })
  const lines = useLines(them, { opponent: us, window, gone })
  if (theirs.isPending || ours.isPending || lines.isPending) return undefined
  const plan = planCalls(
    ok(theirs.data)?.bans ?? [],
    ok(ours.data)?.bans ?? [],
    ok(lines.data)?.target ?? [],
  )
  return plan.expect.length < 2 ? planCalls([], [], []) : plan
}

/** What to expect from them, and who to have ready or else ban next; undefined while they load. */
export function useWaits(them: string, window: string) {
  const us = useUs(them) ?? ''
  const { name } = useTeamList()
  const plan = usePlan(them, us, window)
  const champions = ok(useChampions(once).data)
  const list = useAccuracyRow('ban_in_list')
  if (!plan) return undefined
  const { expect, ready, next } = plan
  if (expect.length === 0) return []
  const art = (...names: string[]) =>
    stripes(names.flatMap((n) => champions?.find((c) => c.name === n)?.icon ?? []))
  const calls: { name: string; call: Call }[] = [
    {
      name: 'They ban',
      call: {
        id: 'expect',
        page: { ...teamTarget(them, 'matchup', { vs: us, window }), hash: BANS_FIRST },
        ...art(...expect.slice(0, NAMED)),
        title: expect.slice(0, NAMED).join(', '),
        ...oddsOf(list),
        test: <Holds kind="ban_in_list" />,
      },
    },
  ]
  if (ready)
    calls.push({
      name: 'Have ready',
      call: {
        id: 'ready',
        page: teamTarget(them, 'matchup', { vs: us, window, chosen: ready.line.champion }),
        ...art(ready.champion),
        title: `${ready.champion} for ${ready.line.in_pool_of}`,
        ...numberOf(ready.line.rate, 'games'),
        league: banLine(ready.line),
        test: <Holds kind="instead_in_list" />,
      },
    })
  else if (next)
    calls.push({
      name: 'Then ban',
      call: {
        id: 'next',
        page: teamTarget(us, 'draft', { vs: them, window }),
        ...art(next.champion),
        title: next.in_pool_of ? `${next.champion}, ${next.in_pool_of} plays it` : next.champion,
        league: `${name(them)} may leave it open`,
        ...numberOf(next.rate, 'games'),
        test: <Holds kind="ban_in_list" />,
      },
    })
  return calls
}

type PlanProps = { them: string; us: string; window: string; games: number }

function Plan({ them, us, window, games }: PlanProps) {
  const { name } = useTeamList()
  const plan = usePlan(them, us, window)
  const champions = ok(useChampions(once).data)
  if (!plan) return <Skeleton role="status" aria-label="Loading" className="h-105" />
  const { expect, ban, ready } = plan
  const lead = ban?.champion ?? expect[0]
  if (!lead) return null
  const icon = champions?.find((c) => c.name === lead)?.icon
  return (
    <Hero
      mark="crown"
      title={`How should ${name(us)} draft against ${name(them)}?`}
      lead="From both teams' latest drafts."
      sub="Names to expect and names to have ready, not a promise: the badge opens its test on later games."
      name={
        <>
          {ban && 'Ban '}
          <ChampionName name={lead} />
        </>
      }
      note={
        ban ? (
          <>
            {ban.in_pool_of ? (
              <>
                <PlayerName name={ban.in_pool_of} /> plays it
              </>
            ) : (
              'They may leave it open'
            )}
            : {shareText(ban.rate)}
          </>
        ) : (
          'The name they ban most'
        )
      }
      test={<Holds kind="ban_in_list" />}
      ground={icon ? splashOf(icon) : ''}
      actions={[
        { label: 'Try the draft', to: teamTarget(us, 'draft', { vs: them, window, auto: true }) },
        { label: 'Beat the forecast', to: teamTarget(them, 'forecast', { vs: us }) },
      ]}
    >
      {isSmall({ count: 0, total: games }) ? `Only ${unitCount(games)} so far: expect` : 'Expect'}{' '}
      {name(them)} to ban {listed(expect.slice(0, NAMED))}.
      {ready && ` Have ${ready.champion} ready for ${ready.line.in_pool_of}.`}
    </Hero>
  )
}
