import type { MatchupOut, Option, Share as ShareValue } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { HeatCell } from '@/components/shared/heat-cell'
import { HistoryPopover } from '@/components/shared/history-popover'
import { PickIcon } from '@/components/shared/pick-icon'
import { GamesOf } from '@/hooks/use-history-games'
import { RankedList } from '@/components/viz/ranked-list'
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
    return (
      <p className="text-muted-foreground">
        One of the teams has no recent drafts to read this from.
      </p>
    )
  if (!options) return <FailedNote res={res} />
  if (options.length === 0)
    return <p className="text-muted-foreground">No list for this matchup.</p>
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

export function ComfortPools({ m, team, opponent }: Pair) {
  const bans = m.bans_on_player.map((p) => ({
    key: p.player,
    label: p.player,
    share: p.rate,
  }))
  return (
    <Block
      mark="ban"
      title={`Can bans empty ${opponent}'s comfort pools?`}
      lead="Lit: still open. Players with one champion left or none come first."
      sub="A player's pool is their recent champions, weighted. Then how often a ban hit the pool in the meetings: a record, not a forecast. Champions marked as gone still count here."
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
      {bans.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 text-label text-muted-foreground">
            Meetings where {team} banned from the pool
          </h3>
          <RankedList
            label="Meetings with a ban on the pool, by player"
            items={bans}
            unit="meetings"
          />
        </>
      )}
    </Block>
  )
}

export function Meetings({
  h,
  win,
  team,
  opponent,
  slugs,
  window,
}: {
  h: NonNullable<MatchupOut['head_to_head']>
  win?: MatchupOut['win']
  team: string
  opponent: string
  slugs: { team: string; opponent: string }
  window: string
}) {
  const vs = slugs.opponent
  const side = (rate: ShareValue, on: 'blue' | 'red') => (
    <HistoryPopover
      title={`Games won on ${on} side`}
      extra={{ opponent: vs, side: on, result: 'won' }}
    >
      <Share share={rate} unit="games" percent />
    </HistoryPopover>
  )
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title="How did their meetings go?"
      lead="Click a count to see the games."
      aside={<Holds kind={h.kind ?? 'head_to_head'} />}
      sub="Games in this window, from the scouted team's side."
    >
      <p>
        {team} won {side(h.blue, 'blue')} on blue and {side(h.red, 'red')} on red.
        {win && (
          <>
            {` Win chance before the draft: ${win.blue}% on blue, ${win.red}% on red. `}
            <Holds kind={win.kind ?? 'win_estimate'} />
          </>
        )}
      </p>
      <div className="mt-4 grid gap-8 sm:grid-cols-2">
        <Counts
          title={`${team} picks against ${opponent}`}
          rows={h.team_picks}
          opponent={slugs.opponent}
        />
        <GamesOf value={{ team: slugs.opponent, window }}>
          <Counts
            title={`${opponent} picks against ${team}`}
            rows={h.opponent_picks}
            opponent={slugs.team}
          />
        </GamesOf>
      </div>
    </Block>
  )
}
