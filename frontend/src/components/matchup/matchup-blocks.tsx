import type { HistoryParams, MatchupOut, Option } from '@/api/generated'
import { useDraftHabits } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/count'
import { GamesLink } from '@/components/shared/games-link'
import { Waffle } from '@/components/viz/waffle'
import { useHistoryGames } from '@/hooks/use-history-games'
import { Section } from '@/components/shared/section'
import { HeatCell, HeatCellLegend, TableWrap } from '@/components/shared/viz'
import { WhyText } from '@/components/shared/why-text'
import { primary } from '@/components/errors/not-found'
import { Skeleton } from '@/components/ui/skeleton'
import { ok } from '@/lib/query/api'
import { Counts } from './champion-lists'

type Pair = { m: MatchupOut; team: string; opponent: string }

type HabitsQuery = { isPending: boolean; data?: { status: number }; refetch: () => unknown }

function listState(q: HabitsQuery) {
  if (q.isPending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (q.data?.status === 200) return undefined
  return (
    <div role="alert" className="space-y-2">
      <p className="text-muted-foreground">Could not load this list.</p>
      <button type="button" className={primary} onClick={() => q.refetch()}>
        Try again
      </button>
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
          <ChampionIcon name={o.champion} size={32} />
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
      <table className="w-full border-separate border-spacing-0">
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
              <HeatCell rate={g.side} />
              <HeatCell rate={g.first_pick} />
            </tr>
          ))}
        </tbody>
      </table>
      <HeatCellLegend />
    </Block>
  )
}

function PoolChampions({ champions }: { champions: string[] }) {
  if (champions.length === 0) return <span className="text-muted-foreground">none open</span>
  return (
    <span className="flex items-center gap-2.5">
      {champions.map((c) => (
        <span key={c} className="flex items-center gap-1.5">
          <ChampionIcon name={c} />
          {c}
        </span>
      ))}
    </span>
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
        <TableWrap>
          <table className="w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 font-medium">Comfort champion</th>
              </tr>
            </thead>
            <tbody>
              {m.empty_pools.map((p) => (
                <tr key={p.player} className="h-9 border-b border-border row-live">
                  <td className="font-medium">{p.player}</td>
                  <td>
                    <PoolChampions champions={p.champions} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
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
      <TableWrap>
        <table className="w-full min-w-[420px] border-collapse">
          <tbody>
            {m.bans_on_player.map((p) => (
              <tr key={p.player} className="h-9 border-b border-border row-live">
                <td className="font-medium">{p.player}</td>
                <td className="text-right">
                  <Share value={{ count: p.count, total: p.total }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </Section>
  )
}

function RowLabel({ label, extra }: { label: string; extra: HistoryParams }) {
  const load = useHistoryGames(extra)
  return <GamesLink load={load}>{label}</GamesLink>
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
                  <td>{extra ? <RowLabel label={label} extra={extra} /> : label}</td>
                  <td className="text-right">
                    <Share value={rate} />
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
