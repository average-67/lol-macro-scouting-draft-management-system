import type { Player, PoolChampion } from '@/api/generated'
import { LoadingArt } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block } from '@/components/shared/layout'
import { PickIcon } from '@/components/shared/pick-icon'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePick } from '@/hooks/use-pick'
import { isSmall } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { TraitList } from './trait-list'

type PoolProps = { player: string; list: PoolChampion[]; open?: boolean; elsewhere?: boolean }

function Pool({ player, list, open, elsewhere }: PoolProps) {
  const { pick } = usePick()
  return (
    <TableWrap label={`${player} champions${elsewhere ? ' for other teams' : ''}`}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Champion</TableHead>
            <TableHead className="text-right">Games on it</TableHead>
            <TableHead className="text-right">Games won</TableHead>
            {open && <TableHead className="text-right">Picked when open</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.slice(0, 5).map((c) => (
            <TableRow
              key={c.champion}
              data-tip={tip(
                `${player} on ${c.champion}`,
                `Played in ${gamesLine(c.games)}`,
                `Won ${gamesLine(c.won)}`,
                !!c.open_picked?.total && `Picked when open: ${gamesLine(c.open_picked)}`,
              )}
              className={cn('row-live', pick === c.champion && 'bg-accent-tint')}
            >
              <TableCell>
                <span className="flex items-center gap-2 font-medium">
                  <PickIcon kind="champion" name={c.champion} size={28} />
                  {c.champion}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <Share share={c.games} unit="games" percent compact />
              </TableCell>
              <TableCell className="text-right">
                <Share share={c.won} unit="games" percent compact />
              </TableCell>
              {open && (
                <TableCell className="text-right">
                  {c.open_picked && c.open_picked.total > 0 ? (
                    <Share share={c.open_picked} unit="games" percent compact />
                  ) : (
                    '—'
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableWrap>
  )
}

type PlayerProps = { p: Player }

export function PlayerCard({ p }: PlayerProps) {
  const pool = p.champions.filter((c) => c.games.count > 0)
  const main = pool[0]?.champion
  return (
    <Block
      mark={p.role ?? 'crown'}
      title={`What does ${p.name} play?`}
      lead="Their champions in pro games, the most played first."
      aside={
        main && <LaneLeaders champion={main} role={p.role} label={`Who beats ${main} in lane?`} />
      }
    >
      <div className="grid h-full gap-x-8 gap-y-5 @3xl:grid-cols-[auto_minmax(0,1fr)]">
        {main && (
          <LoadingArt
            name={main}
            className="h-full max-h-96 min-h-72 w-44 rounded-lg object-cover @max-3xl:hidden"
          />
        )}
        <div className="grid min-w-0 content-between gap-4">
          <p className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
            <PlayerFlag handle={p.name} />
            <PlayerRegion handle={p.name} />
            <span className="capitalize">{p.role ?? 'Role unknown'}</span>
            {p.rookie && ', new to pro'}
            <span>
              Played <Share share={p.played} unit="games" percent />
            </span>
            {isSmall(p.played) && 'Few games: most picks will be outside this pool'}
          </p>
          <Pool player={p.name} list={pool} open />
        </div>
      </div>
    </Block>
  )
}

export const BeforeBlock = ({ p }: PlayerProps) => (
  <Block
    mark="crown"
    title="What did they play before?"
    lead={`${p.name}'s champions with other teams.`}
    sub="History only: it does not count for the forecasts."
  >
    <Pool player={p.name} list={p.before ?? []} elsewhere />
  </Block>
)

export const TraitsBlock = ({ p }: PlayerProps) => (
  <Block
    mark="level"
    title={`How does ${p.name} play?`}
    lead="Further right: higher in the role."
    sub="Beside the role in their league. The line in the middle is the middle of the role."
  >
    <TraitList traits={p.traits ?? []} />
  </Block>
)
