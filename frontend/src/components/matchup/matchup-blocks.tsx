import type { HistoryParams, MatchupOut, Option, Share as ShareValue } from '@/api/generated'
import { useDraftHabits } from '@/api/generated'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { HeatCell } from '@/components/shared/heat-cell'
import { HistoryPopover } from '@/components/shared/history-popover'
import { PickIcon } from '@/components/shared/pick-icon'
import { Waffle } from '@/components/viz/waffle'
import { Section } from '@/components/shared/section'
import { TableWrap } from '@/components/shared/viz'
import { WhyText } from '@/components/shared/why-text'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ok } from '@/lib/query/api'
import { Counts } from './champion-lists'
import { BansOnPlayerRow, EmptyPoolRow } from './player-pools'

type Pair = { m: MatchupOut; team: string; opponent: string }

type HabitsQuery = { isPending: boolean; data?: { status: number }; refetch: () => unknown }

function listState(q: HabitsQuery) {
  if (q.isPending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (q.data?.status === 200) return undefined
  return (
    <div role="alert" className="space-y-2">
      <p className="text-muted-foreground">Could not load this list.</p>
      <Button onClick={() => q.refetch()}>Try again</Button>
    </div>
  )
}

export function Options({ options, pending }: { options?: Option[]; pending: boolean }) {
  if (pending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (!options || options.length === 0)
    return <p className="text-muted-foreground">No list for this matchup in this window.</p>
  return (
    <ul className="divide-y divide-border">
      {options.map((o) => (
        <li
          key={`${o.champion}${o.role}`}
          className="flex items-start gap-3 py-2 first:pt-0 last:pb-0"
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

export function OpenWith({
  m,
  team,
  opponent,
  slugs,
}: Pair & { slugs: { team: string; opponent: string } }) {
  const ours = useDraftHabits(slugs.team, { window: m.window.key })
  const theirs = useDraftHabits(slugs.opponent, { window: m.window.key })
  const aimed = (ok(ours.data)?.champions ?? [])
    .filter((c) => c.banned_against.count > 0)
    .sort((a, b) => b.banned_against.count - a.banned_against.count)
    .slice(0, 5)
    .map((c) => ({ champion: c.champion, rate: c.banned_against }))
  const firsts = ok(theirs.data)?.first_picks ?? []
  return (
    <Block
      title={`What does ${opponent} open with?`}
      sub="Their first pick of the game, and what every opponent banned most against the scouted team"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <Counts title={`${opponent} first picks`} rows={firsts}>
          {listState(theirs)}
        </Counts>
        <Counts title={`Banned against ${team}`} rows={aimed} banned>
          {listState(ours)}
        </Counts>
      </div>
    </Block>
  )
}

export function SideByGame({ m, opponent }: Omit<Pair, 'team'>) {
  return (
    <Block
      title={`How do ${opponent}'s side and pick order shift by game?`}
      sub="Over every series of theirs in this window"
    >
      <table className="w-full border-separate border-spacing-0.5">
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
      </table>
    </Block>
  )
}

export function EmptyPools({ m, opponent }: Omit<Pair, 'team'>) {
  return (
    <Section
      title={`${opponent} players a ban can leave without a comfort pick`}
      sub="Players with at most one of their pool champions (recent games, weighted) still open"
    >
      {m.empty_pools.length === 0 ? (
        <p className="text-muted-foreground">No player is down to one comfort champion or none.</p>
      ) : (
        <ul aria-label="Comfort pools by player" className="divide-y divide-border">
          {m.empty_pools.map((p) => (
            <EmptyPoolRow key={p.player} p={p} />
          ))}
        </ul>
      )}
    </Section>
  )
}

export function BansOnPlayers({ m, team, opponent }: Pair) {
  if (m.bans_on_player.length === 0) return null
  return (
    <Section
      title={`How often did ${team} ban ${opponent}'s comfort champions?`}
      sub="Meetings where the ban hit a champion from that player's comfort pool; a record, not a forecast"
    >
      <ul
        aria-label="Meetings with a ban on the pool, by player"
        className="divide-y divide-border"
      >
        {m.bans_on_player.map((p) => (
          <BansOnPlayerRow key={p.player} p={p} team={team} />
        ))}
      </ul>
    </Section>
  )
}

function RowCount({ rate, extra }: { rate: ShareValue; extra?: HistoryParams }) {
  const count = <Share share={rate} unit="games" percent />
  return extra ? (
    <HistoryPopover title={`Games behind ${rate.count} of ${rate.total}`} extra={extra}>
      {count}
    </HistoryPopover>
  ) : (
    count
  )
}

export function Meetings({
  h,
  win,
  team,
  opponent,
  slugs,
}: {
  h: NonNullable<MatchupOut['head_to_head']>
  win?: MatchupOut['win']
  team: string
  opponent: string
  slugs: { opponent: string }
}) {
  const vs = slugs.opponent
  const rows = [
    [`${team} won`, h.games, { opponent: vs, result: 'won' }],
    [`${team} won a series`, h.series_won],
    [`${team} won on blue side`, h.blue, { opponent: vs, side: 'blue', result: 'won' }],
    [`${team} won on red side`, h.red, { opponent: vs, side: 'red', result: 'won' }],
    [`${team} picked first`, h.first_pick],
  ] as const
  return (
    <Section
      title="Their meetings"
      aside={<Holds kind={h.kind ?? 'head_to_head'} />}
      sub="Games in this window, from the scouted team's side"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <Waffle share={h.games} label={`${team} won`} />
        {win && (
          <p>
            Win chance for {team} before the draft: {win.blue}% on blue, {win.red}% on red.
          </p>
        )}
      </div>
      <div className="mt-6">
        <TableWrap>
          <table className="w-full border-collapse">
            <tbody>
              {rows.map(([label, rate, extra]) => (
                <tr key={label} className="h-9 border-b border-border">
                  <td>{label}</td>
                  <td className="text-right">
                    <RowCount rate={rate} extra={extra} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </div>
      <div className="mt-6 grid gap-8 sm:grid-cols-2">
        <Counts title={`${team} picks against ${opponent}`} rows={h.our_picks} />
        <Counts title={`${opponent} picks against ${team}`} rows={h.their_picks} />
      </div>
    </Section>
  )
}
