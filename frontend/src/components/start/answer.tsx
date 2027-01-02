import {
  type HabitsOut,
  type HistorySeries,
  type Line,
  useChampions,
  useForecastRoute,
  useLines,
  type Option,
  type Why,
  WhyCode,
} from '@/api/generated'
import type { Call } from '@/components/shared/cards/call-cards'
import { Hero } from '@/components/shared/cards/hero'
import { Holds } from '@/components/shared/cards/holds'
import { ChampionName, PlayerName } from '@/components/shared/layout/names'
import { AheadBar, Signature } from '@/components/shared/cards/signature'
import { BarList } from '@/components/shared/charts/bars'
import { trendStat } from '@/components/shared/charts/trend'
import { ChampionIcon, useSplash } from '@/components/shared/pictures/champion-icon'
import { ShareIcon } from '@/components/shared/charts/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/address/use-links'
import { useLineup } from '@/hooks/data/use-lineup'
import { useTeamList } from '@/hooks/data/use-teams'
import { tipOn } from '@/lib/app/tips/tips'
import { planCalls } from '@/lib/draft/plan-calls'
import { splashOf } from '@/lib/game/head-art'
import { BANS_FIRST, teamTarget } from '@/lib/nav/nav'
import { ALL_GAMES } from '@/lib/nav/window'
import { once } from '@/lib/query/query'
import { ok } from '@/lib/query/api'
import { championTrend } from '@/lib/stats/player-trend'
import { live, numberOf, pct, percent, percentText, shareText, solid } from '@/lib/stats/shapes'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { signedText } from '@/lib/text/units'
import { stripes } from './stripes'
import { useUs } from './use-us'

const NAMED = 3

export const banLine = ({ champion, elsewhere }: Line) =>
  `${champion} banned${elsewhere ? `, vs others ${shareText(elsewhere)}` : ''}`

function whyWords({ code, subject }: Why, against: string, by: string) {
  const words: Partial<Record<WhyCode, string>> = {
    [WhyCode.in_player_pool]: `${subject} plays it`,
    [WhyCode.team_bans_phase]: `${by} bans it`,
    [WhyCode.team_banned_versus]: `${by} bans it against them`,
    [WhyCode.banned_against_us]: `Teams ban it against ${against}`,
    [WhyCode.league_priority]: 'The league bans it',
  }
  return words[code]
}

export function banWords({ why }: Pick<Option, 'why'>, against: string, by: string) {
  const counted = why.find((w) => w.rate)
  return counted && whyWords(counted, against, by)
}

type AnswerProps = { team: string; window: string; h: HabitsOut; matches?: HistorySeries[] }

export function Answer({ team, window, h, matches = [] }: AnswerProps) {
  const us = useUs(team)
  return us ? (
    <Plan key={`${team}|${us}`} them={team} us={us} window={window} h={h} matches={matches} />
  ) : (
    <MainPick team={team} h={h} matches={matches} />
  )
}

type MainPickProps = { team: string; h: HabitsOut; matches: HistorySeries[] }

function MainPick({ team, h, matches }: MainPickProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const { lineup } = useLineup()
  const top = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
    .slice(0, NAMED)
  const main = top[0]
  const ground = useSplash(main?.champion)
  if (!main) return null
  const { picked, won, banned } = championTrend(matches, main.champion)
  const [who] = lineup
    .flatMap((p) => {
      const own = p.champions.find((c) => c.champion === main.champion && c.games.count > 0)
      return own ? [{ name: p.name, share: own.games }] : []
    })
    .toSorted((a, b) => b.share.count - a.share.count)
  const all = h.record.games
  const without = { count: all.count - main.won.count, total: all.total - main.won.total }
  const gap = percent(main.won) - percent(without)
  return (
    <Hero
      mark="crown"
      title={`Main pick of ${name(team)}`}
      lead="The champion they pick most in these games."
      name={<ChampionName name={main.champion} />}
      note={
        <Signature
          label="Most picked"
          picks={top.map((c) => ({
            name: c.champion,
            icon: <ChampionIcon name={c.champion} size={32} />,
            go: links.champion(c.champion),
            tip: shareCard(c.champion, c.picked, {
              sub: 'Picked',
              rows: [shareRow('Won', c.won)],
            }),
          }))}
        />
      }
      ground={ground}
      stats={[
        trendStat('Picked', main.picked, 'games', picked),
        trendStat('Won', main.won, 'games', won),
        trendStat('Bans faced', main.banned_against, 'games', banned),
      ]}
    >
      {solid(main.won) && solid(without) && (
        <AheadBar
          label={`Wins ${gap < 0 ? 'less' : 'more'} with it`}
          part={pct(main.won) / 100}
          line={pct(without) / 100}
          note={
            <span {...tipOn(shareCard(`Without ${main.champion}`, without, { sub: 'Won' }))}>
              Without it {percentText(without)}
            </span>
          }
          value={`${signedText(gap)} points`}
          behind={gap < 0}
        />
      )}
      {who && (
        <p className="text-label font-medium">
          <PlayerName name={who.name} /> plays it: <ShareIcon share={who.share} />
        </p>
      )}
    </Hero>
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
  const { expect, rates, ready, next } = plan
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
        title: expect[0]!,
        ...(rates[0] ? numberOf(rates[0], 'games') : { value: '', sample: '' }),
        league: `Then ${expect.slice(1, NAMED).join(' and ')}`,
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

type PlanProps = {
  them: string
  us: string
  window: string
  h: HabitsOut
  matches: HistorySeries[]
}

function Plan({ them, us, window, h, matches }: PlanProps) {
  const { name } = useTeamList()
  const plan = usePlan(them, us, window)
  const champions = ok(useChampions(once).data)
  if (!plan) return <Skeleton role="status" aria-label="Loading" className="h-105" />
  const { expect, ban } = plan
  const lead = ban?.champion ?? expect[0]
  if (!lead) return null
  const why = (ban?.why ?? []).flatMap((w) => {
    const label = whyWords(w, name(them), name(us))
    return label && live(w.rate) ? [{ key: w.code, label, share: w.rate }] : []
  })
  const owner = ban?.in_pool_of ?? ban?.why.find((w) => w.code === WhyCode.in_player_pool)?.subject
  const record = h.champions.find((c) => c.champion === lead)
  const trend = championTrend(matches, lead)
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
        !ban ? (
          'The name they ban most'
        ) : owner ? (
          <>
            <PlayerName name={owner} /> plays it
          </>
        ) : undefined
      }
      test={<Holds kind="ban_in_list" />}
      ground={icon ? splashOf(icon) : ''}
      actions={[
        { label: 'Try the draft', to: teamTarget(us, 'draft', { vs: them, window, auto: true }) },
        { label: 'Beat the forecast', to: teamTarget(them, 'forecast', { vs: us }) },
      ]}
      stats={
        record && live(record.picked)
          ? [
              trendStat('Picked', record.picked, 'games', trend.picked),
              ...(live(record.won) ? [trendStat('Won', record.won, 'games', trend.won)] : []),
            ]
          : []
      }
    >
      {why.length > 0 && <BarList stacked unit="games" items={why.slice(0, NAMED)} />}
    </Hero>
  )
}
