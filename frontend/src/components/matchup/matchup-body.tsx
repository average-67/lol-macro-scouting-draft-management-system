import type { MatchupOut, Share as ShareValue } from '@/api/generated'
import { useForecastRoute, useHabits, useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { HistoryList } from '@/components/history/history-list'
import { BanImpact } from '@/components/shared/ban-impact'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, type Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Holds } from '@/components/shared/holds'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { WhyText } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { ok } from '@/lib/query/api'
import { GonePicker } from './gone-picker'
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

export function MatchupBody(props: BodyProps) {
  const { m, team, opponent, slugs, window, gone } = props
  const preview = useForecastRoute(
    slugs.team,
    { opponent: slugs.opponent, gone: gone.length ? gone : undefined },
    undefined,
  )
  const pv = ok(preview.data)
  const habits = useHabits(slugs.opponent, { window })
  const theirs = ok(habits.data)
  const against = ok(
    useLines(slugs.team, {
      opponent: slugs.opponent,
      window,
      gone: gone.length ? gone : undefined,
    }).data,
  )
  const met = !against || against.protect.length + against.target.length > 0
  const first = pv?.bans[0]
  const lines: Line[] = [strengthLine(props)]
  if (first)
    lines.push({
      lead: `Expect a first ban on ${first.champion} from ${team}.`,
      rest: <>{first.why[0] && <WhyText w={first.why[0]} />} From their latest drafts.</>,
    })
  return (
    <>
      <VerdictLines lines={lines}>
        {m.strength.word === 'edge' && <Holds kind="win_gate" />}
      </VerdictLines>
      <GonePicker gone={gone} />
      <Bento page="matchup">
        <Tile id="bans" span={6}>
          <Block
            mark="ban"
            title={`What will ${team} ban first?`}
            aside={<Holds kind="ban_in_list" />}
            lead="Likeliest first, each with its reasons."
            sub="Bans at the first step, from their latest drafts, not the chosen window."
          >
            <Options options={pv?.bans} pending={preview.isPending} res={preview.data} />
          </Block>
        </Tile>
        <Tile id="picks" span={6}>
          <Block
            mark="crown"
            title={`What will ${team} pick first?`}
            aside={<Holds kind="pick_first" />}
            lead="Likeliest first, each with its reasons."
            sub="First picks over all five roles, from their latest drafts, not the chosen window."
          >
            <Options options={pv?.first_picks} pending={preview.isPending} res={preview.data} />
          </Block>
        </Tile>
        {(met ? (['protect', 'target'] as const) : []).map((side) => (
          <Tile key={side} id={side} span={6}>
            <LinesBlock
              side={side}
              slugs={slugs}
              names={{ team, opponent }}
              window={window}
              gone={gone}
            />
          </Tile>
        ))}
        <Tile id="impact" span={7}>
          <BanImpact
            champions={theirs?.champions}
            name={opponent}
            waiting={
              habits.isPending ? (
                <Skeleton role="status" className="h-24" aria-label="Loading" />
              ) : (
                <FailedNote res={habits.data} />
              )
            }
          />
        </Tile>
        <Tile id="sides" span={5}>
          <SideByGame m={m} opponent={opponent} />
        </Tile>
        <Tile id="pools" span={m.head_to_head ? 6 : 12}>
          <ComfortPools m={m} team={team} opponent={opponent} />
        </Tile>
        {m.head_to_head && (
          <Tile id="meetings" span={6}>
            <Meetings h={m.head_to_head} team={team} opponent={opponent} />
          </Tile>
        )}
        <Tile id="history" span={12}>
          <HistoryList
            team={slugs.team}
            window={window}
            opponent={slugs.opponent}
            title="Past meetings"
          />
        </Tile>
      </Bento>
    </>
  )
}
