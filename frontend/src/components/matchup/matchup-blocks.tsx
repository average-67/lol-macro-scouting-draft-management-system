import { Table } from '@/components/ui/table'
import type { MatchupOut, Option } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Holds } from '@/components/shared/holds'
import { BarList } from '@/components/shared/bars'
import { Block, Note, Part } from '@/components/shared/layout'
import { StatTile } from '@/components/shared/plots'
import { HeatCell } from '@/components/shared/heat-cell'
import { PickIcon } from '@/components/shared/pick-icon'
import { WhyText, whyTip } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { Counts } from './champion-lists'
import { EmptyPoolRow } from './player-pools'

type Pair = { m: MatchupOut; team: string; opponent: string }

type OptionsProps = {
  options?: Option[]
  pending: boolean
  res?: { status: number; data: unknown }
}

export function Options({ options, pending, res }: OptionsProps) {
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
          className="row-live -mx-1.5 flex items-start gap-3 rounded-sm px-1.5 py-2"
        >
          <PickIcon kind="champion" name={o.champion} size={32} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {o.champion}{' '}
              <span className="text-label font-normal text-faint capitalize">{o.role ?? ''}</span>
            </div>
            <ul className="text-label text-muted-foreground">
              {o.why.slice(0, 2).map((w, i) => (
                <li key={i}>
                  <WhyText w={w} />
                </li>
              ))}
            </ul>
          </div>
          <LaneLeaders champion={o.champion} role={o.role} />
        </li>
      ))}
    </ul>
  )
}

export function SideByGame({ m, opponent }: Omit<Pair, 'team'>) {
  return (
    <Block
      mark="sword"
      title={`How do ${opponent}'s side and pick order shift by game?`}
      lead="Stronger colour: more of those games."
      sub="Over every series of theirs in this window."
    >
      <Table className="w-full border-separate border-spacing-0.5">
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
              <HeatCell share={g.side} top={100} tip={`Game ${g.game_number}, red side`} />
              <HeatCell
                share={g.first_pick}
                top={100}
                tip={`Game ${g.game_number}, picked first`}
              />
            </tr>
          ))}
        </tbody>
      </Table>
    </Block>
  )
}

export function ComfortPools({ m, team, opponent }: Pair) {
  const bans = m.bans_on_player.map((p) => ({
    key: p.player,
    label: p.player,
    share: p.rate,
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
            <EmptyPoolRow key={p.player} p={p} />
          ))}
        </ul>
      )}
      {bans.length > 0 && (
        <Part title={`Meetings where ${team} banned from the pool`} className="mt-4">
          <BarList items={bans} unit="meetings" />
        </Part>
      )}
    </Block>
  )
}

type MeetingsProps = {
  h: NonNullable<MatchupOut['head_to_head']>
  team: string
  opponent: string
}

export const Meetings = ({ h, team, opponent }: MeetingsProps) => (
  <Block
    mark="sword"
    title="How did their meetings go?"
    lead={`Games between the two in this window, from ${team}'s side.`}
    aside={<Holds kind={h.kind ?? 'head_to_head'} />}
  >
    <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3">
      <StatTile label="Games won" share={h.games} unit="games" />
      <StatTile label="Series won" share={h.series_won} unit="series" />
      <StatTile label="Picked first" share={h.first_pick} unit="games" />
      <StatTile label="Won on blue" share={h.blue} unit="games" />
      <StatTile label="Won on red" share={h.red} unit="games" />
    </ul>
    <div className="mt-5 grid gap-8 @md:grid-cols-2">
      <Counts title={`${team} picks`} rows={h.team_picks} />
      <Counts title={`${opponent} picks`} rows={h.opponent_picks} />
    </div>
  </Block>
)
