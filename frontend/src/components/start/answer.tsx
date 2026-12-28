import { type AccuracyRow, useChampions, useForecastRoute, useLines } from '@/api/generated'
import { Hero, Waiting } from '@/components/dash/hero'
import type { Call } from '@/components/shared/call-cards'
import { Holds } from '@/components/shared/holds'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { useTeamList } from '@/hooks/use-teams'
import { planCalls } from '@/lib/draft/plan-calls'
import { splashOf } from '@/lib/game/head-art'
import { teamTarget } from '@/lib/nav/nav'
import { once } from '@/lib/query/query'
import { ok } from '@/lib/query/api'
import { percentOf, percentText, xOfN } from '@/lib/stats/shapes'
import { stripes } from './stripes'
import { useUs } from './use-us'

const NAMED = 3

const listed = (names: string[]) => [names.slice(0, -1).join(', '), names.at(-1)].join(' and ')

type AnswerProps = { team: string; window: string }

/** The first thing on Start: what to do about this opponent in one sentence and three calls. */
export function Answer({ team, window }: AnswerProps) {
  const us = useUs(team)
  return us ? <Plan key={`${team}|${us}`} them={team} us={us} window={window} /> : null
}

/** How often a list like ours held the real ban, beside the plain guess. */
const oddsOf = (row?: AccuracyRow) => ({
  value: row?.ours ? percentText(row.ours) : '',
  sample: row?.ours ? xOfN(row.ours, 'bans') : '',
  ...(row?.ours &&
    row.guess && {
      league: `Plain guess ${percentText(row.guess)}`,
      versus: { own: percentOf(row.ours), league: percentOf(row.guess), percent: true },
    }),
})

type PlanProps = { them: string; us: string; window: string }

function Plan({ them, us, window }: PlanProps) {
  const { name } = useTeamList()
  const theirs = useForecastRoute(them, { opponent: us })
  const ours = useForecastRoute(us, { opponent: them })
  const lines = useLines(them, { opponent: us, window })
  const champions = ok(useChampions(once).data)
  const list = useAccuracyRow('ban_in_list')
  if (theirs.isPending || ours.isPending || lines.isPending)
    return (
      <Skeleton role="status" aria-label="Loading" className="h-120 md:col-span-2 xl:col-span-9" />
    )
  const { expect, ban, ready } = planCalls(
    ok(theirs.data)?.bans ?? [],
    ok(ours.data)?.bans ?? [],
    ok(lines.data)?.target ?? [],
  )
  if (expect.length < 2) return null
  const more = expect.slice(NAMED)
  const art = (...names: string[]) =>
    stripes(names.flatMap((n) => champions?.find((c) => c.name === n)?.icon ?? []))
  const versus = (page: 'draft' | 'matchup', team = them, vs = us) => teamTarget(team, page, { vs })
  const calls: { name: string; calls: Call[] }[] = [
    {
      name: 'They ban',
      calls: [
        {
          id: 'expect',
          page: versus('matchup'),
          ...art(...expect),
          title: expect.slice(0, NAMED).join(', '),
          note: `${more.length ? `Then ${more.join(' and ')}. ` : ''}How often a ban was in such a list`,
          ...oddsOf(list),
          test: <Holds kind="ban_in_list" />,
        },
      ],
    },
  ]
  if (ban)
    calls.push({
      name: 'You ban',
      calls: [
        {
          id: 'ban',
          page: versus('draft', us, them),
          ...art(ban.champion),
          title: ban.champion,
          note: ban.in_pool_of
            ? `${ban.in_pool_of} plays it, and ${name(them)} may leave it open`
            : `${name(them)} may leave it open`,
          value: percentText(ban.rate),
          sample: xOfN(ban.rate),
          test: <Holds kind="ban_in_list" />,
        },
      ],
    })
  if (ready)
    calls.push({
      name: 'Have ready',
      calls: [
        {
          id: 'ready',
          page: versus('matchup'),
          ...art(ready.champion),
          title: `${ready.champion} for ${ready.line.in_pool_of}`,
          note: `They ban ${ready.line.champion} against you`,
          value: percentText(ready.line.rate),
          league: ready.line.elsewhere ? `Others ${percentText(ready.line.elsewhere)}` : undefined,
          sample: xOfN(ready.line.rate, 'meetings'),
          test: <Holds kind="instead_in_list" />,
        },
      ],
    })
  const [first] = calls
  const rest = calls.filter((c) => c !== first && c.calls[0].id !== 'ban')
  const lead = ban?.champion ?? expect[0]
  const icon = champions?.find((c) => c.name === lead)?.icon
  return (
    <>
      <Hero
        className="md:col-span-2 xl:col-span-6"
        title={`How should ${name(us)} draft against ${name(them)}?`}
        name={ban ? `Ban ${lead}` : lead}
        note={
          ban
            ? `${ban.in_pool_of ? `${ban.in_pool_of} plays it` : 'They may leave it open'}: ${percentText(ban.rate)} (${xOfN(ban.rate)})`
            : 'The name they ban most'
        }
        test={<Holds kind="ban_in_list" />}
        ground={icon ? splashOf(icon) : ''}
        plan={{ label: 'Try the draft', to: teamTarget(us, 'draft', { vs: them, auto: true }) }}
        forecast={teamTarget(them, 'forecast', { vs: us })}
      >
        Expect {name(them)} to ban {listed(expect.slice(0, NAMED))}.{ban && ` Ban ${ban.champion}`}
        {ready &&
          `${ban ? ', and have' : ' Have'} ${ready.champion} ready for ${ready.line.in_pool_of}`}
        {(ban || ready) && '.'}
      </Hero>
      <div className="grid gap-4 md:col-span-2 md:auto-cols-fr md:grid-flow-col xl:col-span-3 xl:grid-flow-row">
        {[first, ...rest].map((c, i) => (
          <Waiting key={c.name} name={c.name} call={c.calls[0]} tint={i ? 'gold' : 'violet'} />
        ))}
      </div>
    </>
  )
}
