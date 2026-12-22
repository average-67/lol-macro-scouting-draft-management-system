import type { MatchupOut, Share as ShareValue } from '@/api/generated'
import { useForecastRoute } from '@/api/generated'
import { Block, Grid2, type Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Holds } from '@/components/shared/holds'
import { PickChip } from '@/components/shared/pick-chip'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { WhyText } from '@/components/shared/why-text'
import { Card } from '@/components/ui/card'
import { ok } from '@/lib/query/api'
import { GonePicker } from './gone-picker'
import { BanImpact } from './ban-impact'
import { LinesBlock } from './lines-block'
import {
  BansOnPlayers,
  EmptyPools,
  Meetings,
  OpenWith,
  Options,
  SideByGame,
} from './matchup-blocks'

type Slugs = { team: string; opponent: string }

type BodyProps = {
  m: MatchupOut
  team: string
  opponent: string
  slugs: Slugs
  gone: string[]
}

const REASONS = {
  too_few_games: 'one of them has under 10 games this season',
  no_shared_league: 'they have not played in the same league this season',
} as const

function Rec({ r }: { r?: ShareValue }) {
  return r ? <Share share={r} unit="games" percent /> : null
}

function strengthLine({ m, team, opponent, slugs }: Omit<BodyProps, 'gone'>): Line {
  const s = m.strength
  const better = s.favourite === slugs.team ? team : opponent
  const won = (slug: string) =>
    s.records[slug] && `${s.records[slug]!.count}/${s.records[slug]!.total}`
  const recordLine = `In ${s.season}, ${team} won ${won(slugs.team) ?? 'no games'} and ${opponent} ${won(slugs.opponent) ?? 'no games'}.`
  return {
    lead:
      s.word === 'edge'
        ? `${better} has the edge on season record.`
        : s.word === 'close'
          ? 'The two season records are close.'
          : recordLine,
    rest:
      s.word === 'none' && s.reason ? (
        `Side by side only: ${REASONS[s.reason]}.`
      ) : (
        <>
          {team} <Rec r={s.records[slugs.team]} />, {opponent} <Rec r={s.records[slugs.opponent]} />{' '}
          in {s.season}. A gap of 15+ points in win share counts as an edge.
        </>
      ),
  }
}

function MatchupKpis({ m, team, opponent, slugs }: Omit<BodyProps, 'gone'>) {
  const s = m.strength
  const h = m.head_to_head
  return (
    <KpiStrip>
      {s.records[slugs.team] && (
        <Kpi label={`${team}, ${s.season} season`} rate={s.records[slugs.team]!} />
      )}
      {s.records[slugs.opponent] && (
        <Kpi label={`${opponent}, ${s.season} season`} rate={s.records[slugs.opponent]!} />
      )}
      {h ? (
        <>
          <Kpi label={`${team} won their meetings`} rate={h.games} />
          <Kpi label={`${team} won a series`} rate={h.series_won} />
          <Kpi label={`${team} picked first`} rate={h.first_pick} />
        </>
      ) : (
        <Card className="col-span-3 shadow-1 p-4 text-muted-foreground">
          Under 2 meetings in this window: no head-to-head.
        </Card>
      )}
    </KpiStrip>
  )
}

export function MatchupBody(props: BodyProps) {
  const { m, team, opponent, slugs, gone } = props
  const preview = useForecastRoute(
    slugs.team,
    { opponent: slugs.opponent, gone: gone.length ? gone : undefined },
    undefined,
  )
  const pv = ok(preview.data)
  const first = pv?.bans[0]
  const lines: Line[] = [strengthLine(props)]
  if (first)
    lines.push({
      lead: `Expect a first ban on ${first.champion} from ${team}.`,
      rest: first.why[0] ? <WhyText w={first.why[0]} /> : undefined,
    })
  return (
    <>
      <VerdictLines lines={lines} />
      {m.strength.word === 'edge' && <Holds kind="win_gate" className="mt-1 inline-block" />}
      <MatchupKpis m={m} team={team} opponent={opponent} slugs={slugs} />
      <GonePicker gone={gone} />
      <div className="mt-3 empty:hidden">
        <PickChip />
      </div>
      <Grid2>
        <Block
          title={`What will ${team} ban first?`}
          aside={<Holds kind="ban_in_list" />}
          sub="Likeliest bans at the first step, from counted rates"
        >
          <Options options={pv?.bans} pending={preview.isPending} />
        </Block>
        <Block
          title={`What will ${team} pick first?`}
          aside={<Holds kind="pick_first" />}
          sub="Likeliest first picks over all five roles"
        >
          <Options options={pv?.first_picks} pending={preview.isPending} />
        </Block>
        <BanImpact opponent={slugs.opponent} name={opponent} window={m.window.key} />
        <LinesBlock slugs={slugs} names={{ team, opponent }} window={m.window.key} />
        <OpenWith m={m} team={team} opponent={opponent} slugs={slugs} />
        <SideByGame m={m} opponent={opponent} />
      </Grid2>
      <EmptyPools m={m} opponent={opponent} />
      <BansOnPlayers m={m} team={team} opponent={opponent} />
      {m.head_to_head && (
        <Meetings h={m.head_to_head} win={m.win} team={team} opponent={opponent} slugs={slugs} />
      )}
    </>
  )
}
