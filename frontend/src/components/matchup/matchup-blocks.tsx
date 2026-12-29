import type { MatchupOut, Option } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Holds } from '@/components/shared/holds'
import { BarList } from '@/components/shared/bars'
import { Block, Note, SubHead } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'
import { HeatCell } from '@/components/shared/heat-cell'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { ChampionName, TeamName } from '@/components/shared/names'
import { type Teams, WhyText, whyTip } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { Table } from '@/components/ui/table'
import { useLineup } from '@/hooks/use-lineup'
import { pct } from '@/lib/stats/shapes'
import { shareTip } from '@/lib/stats/tip'
import { Counts } from './champion-lists'
import { EmptyPoolRow } from './player-pools'

type Pair = { m: MatchupOut; team: string; opponent: string; slugs: Slugs }
type Slugs = { team: string; opponent: string }

type OptionsProps = {
  options?: Option[]
  pending: boolean
  res?: { status: number; data: unknown }
  teams: Teams
}

export function Options({ options, pending, res, teams }: OptionsProps) {
  if (pending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (res?.status === 422)
    return <Note>One of the teams has no recent drafts to read this from.</Note>
  if (!options) return <FailedNote res={res} />
  if (options.length === 0) return <Note>No list for this matchup.</Note>
  return (
    <ul className="divide-y divide-border">
      {options.map((o) => (
        <li
          key={`${o.champion}${o.role}`}
          data-tip={whyTip(o)}
          className="-mx-1.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-sm px-1.5 py-2"
        >
          <span className="inline-flex sm:row-span-2">
            <ChampionIcon name={o.champion} size={32} />
          </span>
          <div className="font-medium">
            <ChampionName name={o.champion} of={teams.of} />{' '}
            <span className="text-label font-normal text-faint capitalize">{o.role ?? ''}</span>
          </div>
          <span className="sm:row-span-2">
            <LaneLeaders champion={o.champion} role={o.role} />
          </span>
          <ul className="text-label text-muted-foreground max-sm:col-span-full max-sm:mt-1 sm:col-start-2">
            {o.why.slice(0, 2).map((w, i) => (
              <li key={i}>
                <WhyText w={w} teams={teams} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

export function SideByGame({ m, opponent }: Pick<Pair, 'm' | 'opponent'>) {
  return (
    <Block
      mark="sword"
      title={`How do ${opponent}'s side and pick order shift by game?`}
      lead="Stronger colour: more of those games."
      sub="Over every series of theirs in this window."
    >
      <Table label="Side and first pick by game">
        <thead>
          <tr className="text-left text-label text-muted-foreground">
            <th className="py-1.5 font-medium">Game</th>
            <th className="w-[38%] text-center font-medium">On red side</th>
            <th className="w-[38%] text-center font-medium">Picked first</th>
          </tr>
        </thead>
        <tbody>
          {m.side_by_game.map((g) => (
            <tr key={g.game_number}>
              <td>Game {g.game_number}</td>
              {[
                { share: g.side, name: 'on red side' },
                { share: g.first_pick, name: 'picked first' },
              ].map(({ share, name }) => (
                <td key={name}>
                  <HeatCell
                    share={share}
                    depth={pct(share) / 100}
                    tip={shareTip(`Game ${g.game_number}, ${name}`, share)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </Block>
  )
}

export function ComfortPools({ m, opponent, slugs }: Pair) {
  const { player } = useLineup(slugs.opponent)
  const bans = m.bans_on_player.map((p) => ({
    key: p.player,
    label: p.player,
    share: p.rate,
    link: player(p.player),
  }))
  if (m.empty_pools.length === 0 && bans.length === 0) return null
  return (
    <Block
      mark="ban"
      title={`Can bans empty ${opponent}'s comfort pools?`}
      lead="Lit: still open. Players with one champion left or none come first."
      sub="A player's pool is their recent champions, weighted. Then how often a ban hit the pool in the meetings: a record, not a forecast. Champions marked as gone still count here."
    >
      {m.empty_pools.length === 0 ? (
        <Note>No player is down to one comfort champion or none.</Note>
      ) : (
        <ul aria-label="Comfort pools by player" className="divide-y divide-border">
          {m.empty_pools.map((p) => (
            <EmptyPoolRow key={p.player} p={p} of={slugs.opponent} />
          ))}
        </ul>
      )}
      {bans.length > 0 && (
        <>
          <div className="mt-4">
            <SubHead>
              Meetings where <TeamName slug={slugs.team} /> banned from the pool
            </SubHead>
          </div>
          <BarList
            label="Meetings with a ban on the pool, by player"
            items={bans}
            unit="meetings"
          />
        </>
      )}
    </Block>
  )
}

type MeetingsProps = Omit<Pair, 'm'> & { h: NonNullable<MatchupOut['head_to_head']> }

export const Meetings = ({ h, team, opponent, slugs }: MeetingsProps) => (
  <Block
    mark="sword"
    title="How did their meetings go?"
    lead={`Games between the two in this window, from ${team}'s side.`}
    aside={<Holds kind={h.kind ?? 'head_to_head'} />}
  >
    <Stats label="Meetings">
      <Stat label="Games won" share={h.games} unit="games" />
      <Stat label="Series won" share={h.series_won} unit="series" />
      <Stat label="Picked first" share={h.first_pick} unit="games" />
      <Stat label="Won on blue" share={h.blue} unit="games" />
      <Stat label="Won on red" share={h.red} unit="games" />
    </Stats>
    <div className="mt-5 grid gap-8 @md:grid-cols-2">
      <Counts
        by={{ slug: slugs.team, name: team }}
        into={{ slug: slugs.opponent, name: opponent }}
        rows={h.team_picks}
      />
      <Counts
        by={{ slug: slugs.opponent, name: opponent }}
        into={{ slug: slugs.team, name: team }}
        rows={h.opponent_picks}
      />
    </div>
  </Block>
)
