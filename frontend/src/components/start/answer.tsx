import {
  type HabitsOut,
  type Line,
  useChampions,
  useForecastRoute,
  useLines,
  type Option,
  WhyCode,
} from '@/api/generated'
import type { Call } from '@/components/shared/cards/call-cards'
import { Hero } from '@/components/shared/cards/hero'
import { Holds } from '@/components/shared/cards/holds'
import { ChampionName, PlayerName } from '@/components/shared/layout/names'
import { useSplash } from '@/components/shared/pictures/champion-icon'
import { ShareIcon } from '@/components/shared/charts/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/data/use-teams'
import { planCalls } from '@/lib/draft/plan-calls'
import { splashOf } from '@/lib/game/head-art'
import { BANS_FIRST, teamTarget } from '@/lib/nav/nav'
import { ALL_GAMES } from '@/lib/nav/window'
import { once } from '@/lib/query/query'
import { ok } from '@/lib/query/api'
import { isSmall, numberOf, shareText } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { stripes } from './stripes'
import { useUs } from './use-us'

const NAMED = 3

export const banLine = ({ champion, elsewhere }: Line) =>
  `${champion} banned${elsewhere ? `, vs others ${shareText(elsewhere)}` : ''}`

export function banWords({ why }: Pick<Option, 'why'>, against: string, by: string) {
  const counted = why.find((w) => w.rate)
  if (!counted) return undefined
  const words: Partial<Record<WhyCode, string>> = {
    [WhyCode.in_player_pool]: `${counted.subject} plays it`,
    [WhyCode.team_bans_phase]: `${by} bans it`,
    [WhyCode.team_banned_versus]: `${by} bans it against them`,
    [WhyCode.banned_against_us]: `Teams ban it against ${against}`,
    [WhyCode.league_priority]: 'The league bans it',
  }
  return words[counted.code]
}

type AnswerProps = { team: string; window: string; h: HabitsOut }

export function Answer({ team, window, h }: AnswerProps) {
  const us = useUs(team)
  return us ? (
    <Plan key={`${team}|${us}`} them={team} us={us} window={window} games={h.games} />
  ) : (
    <MainPick team={team} h={h} />
  )
}

type MainPickProps = { team: string; h: HabitsOut }

function MainPick({ team, h }: MainPickProps) {
  const { name } = useTeamList()
  const [main, ...others] = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
  const ground = useSplash(main?.champion)
  if (!main) return null
  const also = others.slice(0, NAMED - 1).map((c) => c.champion)
  return (
    <Hero
      mark="crown"
      title={`Main pick of ${name(team)}`}
      lead="The champion they pick most in these games."
      name={<ChampionName name={main.champion} />}
      ground={ground}
      stats={[
        { label: 'Picked', ...numberOf(main.picked) },
        { label: 'Won', ...numberOf(main.won) },
        { label: 'Bans faced', ...numberOf(main.banned_against) },
      ]}
      said={also.length > 0 && `Then ${also.join(' and ')}.`}
    />
  )
}

export function usePlan(them: string, us: string, window: string, gone?: string[]) {
  const query = { enabled: !!us }
  const theirs = useForecastRoute(them, { opponent: us, gone }, { query })
  const ours = useForecastRoute(us, { opponent: them, gone }, { query })
  const lines = useLines(them, { opponent: us, window, gone }, { query })
  if (theirs.isPending || ours.isPending || lines.isPending) return undefined
  const plan = planCalls(
    ok(theirs.data)?.bans ?? [],
    ok(ours.data)?.bans ?? [],
    ok(lines.data)?.target ?? [],
  )
  return plan.expect.length < 2 ? planCalls([], [], []) : plan
}

export function useWaits(them: string, window: string) {
  const us = useUs(them) ?? ''
  const plan = usePlan(them, us, window)
  const champions = ok(useChampions(once).data)
  const { name } = useTeamList()
  if (!us) return []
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
        value: '',
        sample: '',
        test: <Holds kind="ban_in_list" />,
      },
    },
  ]
  if (ready)
    calls.push({
      name: `Have ready for ${ready.line.in_pool_of}`,
      call: {
        id: 'ready',
        page: teamTarget(them, 'matchup', { vs: us, window, chosen: ready.line.champion }),
        ...art(ready.champion),
        title: ready.champion,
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
        title: next.champion,
        ...numberOf(next.rate, 'games'),
        league: banWords(next, name(them), name(us)),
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
  const counted = ban?.why.find((w) => w.rate)
  const words = ban && banWords(ban, name(them), name(us))
  const icon = champions?.find((c) => c.name === lead)?.icon
  return (
    <Hero
      mark="crown"
      title={`Plan of ${name(us)} vs ${name(them)}`}
      lead="From both teams' latest drafts."
      sub="Names to expect and names to have ready, not a promise: the badge opens its test on later games."
      aside={window === ALL_GAMES ? undefined : 'Latest drafts'}
      name={
        <>
          {ban && 'Ban '}
          <ChampionName name={lead} />
        </>
      }
      note={
        ban ? (
          <>
            {counted?.code === WhyCode.in_player_pool ? (
              <>
                <PlayerName name={counted.subject ?? undefined} /> plays it
              </>
            ) : (
              <>
                {ban.in_pool_of && (
                  <>
                    <PlayerName name={ban.in_pool_of} /> plays it.{' '}
                  </>
                )}
                {words}
              </>
            )}
            {words && (
              <>
                : <ShareIcon share={ban.rate} />
              </>
            )}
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
      said={
        <>
          {isSmall({ count: 0, total: games }) && `Only ${unitCount(games)} so far. `}
          Likely bans: {expect.slice(0, NAMED).join(', ')}.
          {ready && ` Have ${ready.champion} ready for ${ready.line.in_pool_of}.`}
        </>
      }
    />
  )
}
