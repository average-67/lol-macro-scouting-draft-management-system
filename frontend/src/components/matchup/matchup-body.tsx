import type { MatchupOut, Share as ShareValue } from '@/api/generated'
import { useForecastRoute } from '@/api/generated'
import { Block, Grid2, type Line, Note, Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Holds } from '@/components/shared/holds'
import { Stat, Stats } from '@/components/shared/stat'
import { WhyText } from '@/components/shared/why-text'
import { BANS_FIRST } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { GonePicker } from './gone-picker'
import { BanImpact } from './ban-impact'
import { LinesBlock } from './lines-block'
import { ComfortPools, Meetings, Options, SideByGame } from './matchup-blocks'

type Slugs = { team: string; opponent: string }

type BodyProps = {
  m: MatchupOut
  team: string
  opponent: string
  slugs: Slugs
  window: string
  gone: string[]
}

const REASONS = {
  too_few_games: 'one of them has under 10 games this season',
  no_shared_league: 'they have not played in the same league this season',
} as const

function Rec({ r }: { r?: ShareValue }) {
  return r ? <Share share={r} unit="games" percent /> : null
}

const EVEN = 5 // percentage points either side of half

const favouriteOf = (chance: number, team: string, opponent: string) =>
  Math.abs(chance - 50) < EVEN ? undefined : chance > 50 ? team : opponent

function strengthLine({ m, team, opponent, slugs }: Omit<BodyProps, 'window' | 'gone'>): Line {
  const s = m.strength
  const better = s.favourite === slugs.team ? team : opponent
  const won = (slug: string) =>
    s.records[slug] && `${s.records[slug]!.count} of ${s.records[slug]!.total}`
  const recordLine = `In ${s.season}, ${team} won ${won(slugs.team) ?? 'no games'} and ${opponent} ${won(slugs.opponent) ?? 'no games'}`
  const played = (slug: string) => m.win?.records[slug]?.total ?? 0
  const record =
    s.word === 'edge'
      ? `${better} has the edge on season record`
      : s.word === 'close'
        ? 'The two season records are close'
        : recordLine
  const favourite = m.win && favouriteOf(m.win.chance, team, opponent)
  const agrees = !favourite || (s.word === 'edge' && favourite === better)
  return {
    lead: agrees ? `${record}.` : `${record}, but ${favourite} is the favourite.`,
    rest: (
      <>
        {s.word === 'none' && s.reason ? (
          `Side by side only: ${REASONS[s.reason]}. `
        ) : (
          <>
            {team} <Rec r={s.records[slugs.team]} />, {opponent}{' '}
            <Rec r={s.records[slugs.opponent]} /> in {s.season}. A gap of 15+ points in win share
            counts as an edge.{' '}
          </>
        )}
        {m.win && (
          <>
            Counting who they played ({played(slugs.team)} and {played(slugs.opponent)} games),{' '}
            {team} wins a game between them about {m.win.chance}% of the time: {m.win.blue}% on
            blue, {m.win.red}% on red. <Holds kind={m.win.kind ?? 'win_estimate'} />
          </>
        )}
      </>
    ),
  }
}

function MatchupKpis({ m, team }: Pick<BodyProps, 'm' | 'team'>) {
  const h = m.head_to_head
  return (
    <Block className="mt-(--g)" mark="sword" title="Who won their meetings?" lead="" sub="">
      {h ? (
        <Stats label="Meetings">
          <Stat label={`Games ${team} won`} share={h.games} />
          <Stat label={`Series ${team} won`} share={h.series_won} unit="series" />
          <Stat label={`Games ${team} picked first`} share={h.first_pick} />
        </Stats>
      ) : (
        <Note>Under 2 meetings in this window: no head-to-head.</Note>
      )}
    </Block>
  )
}

export function MatchupBody(props: BodyProps) {
  const { m, team, opponent, slugs, window, gone } = props
  const preview = useForecastRoute(
    slugs.team,
    { opponent: slugs.opponent, gone: gone.length ? gone : undefined },
    undefined,
  )
  const pv = ok(preview.data)
  const acting = { of: slugs.team, vs: slugs.opponent }
  const first = pv?.bans[0]
  const lines: Line[] = [strengthLine(props)]
  if (first)
    lines.push({
      lead: `Expect a first ban on ${first.champion} from ${team}.`,
      rest: (
        <>
          {first.why[0] && (
            <>
              <WhyText w={first.why[0]} />.
            </>
          )}{' '}
          From their latest drafts.
        </>
      ),
    })
  return (
    <>
      <Verdict line={lines[0]} more={lines.slice(1)}>
        {m.strength.word === 'edge' && <Holds kind="win_gate" />}
      </Verdict>
      <MatchupKpis m={m} team={team} />
      <GonePicker gone={gone} />
      <Grid2>
        <Block
          mark="ban"
          title={`What will ${team} ban first?`}
          aside={<Holds kind="ban_in_list" />}
          lead="Likeliest first, each with its reasons."
          sub="Bans at the first step, from their latest drafts, not the chosen window."
        >
          <div id={BANS_FIRST} className="scroll-mt-52" />
          <Options
            options={pv?.bans}
            pending={preview.isPending}
            res={preview.data}
            teams={acting}
          />
        </Block>
        <Block
          mark="crown"
          title={`What will ${team} pick first?`}
          aside={<Holds kind="pick_first" />}
          lead="Likeliest first, each with its reasons."
          sub="First picks over all five roles, from their latest drafts, not the chosen window."
        >
          <Options
            options={pv?.first_picks}
            pending={preview.isPending}
            res={preview.data}
            teams={acting}
          />
        </Block>
        <LinesBlock slugs={slugs} names={{ team, opponent }} window={window} gone={gone} />
      </Grid2>
      <Grid2>
        <BanImpact opponent={slugs.opponent} name={opponent} window={window} />
        <SideByGame m={m} opponent={opponent} />
        <ComfortPools m={m} team={team} opponent={opponent} slugs={slugs} />
      </Grid2>
      {m.head_to_head && (
        <Meetings h={m.head_to_head} team={team} opponent={opponent} slugs={slugs} />
      )}
    </>
  )
}
