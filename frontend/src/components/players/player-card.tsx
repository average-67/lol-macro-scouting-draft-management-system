import type { Player, PoolChampion } from '@/api/generated'
import { LoadingArt } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { SubHead } from '@/components/shared/layout'
import { fewKey } from '@/components/shared/legend'
import { LevelTimes } from '@/components/shared/level-times'
import { PickIcon } from '@/components/shared/pick-icon'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Card } from '@/components/ui/card'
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
    <Table
      label={`${player} champions${elsewhere ? ' for other teams' : ''}`}
      className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5"
    >
      <TableHeader>
        <TableRow>
          <TableHead>Champion</TableHead>
          <TableHead>Games on it</TableHead>
          <TableHead>Games won</TableHead>
          {open && <TableHead>Picked when open</TableHead>}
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
            <TableCell>
              <Share
                share={c.games}
                unit="games"
                percent
                compact
                className="max-sm:whitespace-normal"
              />
            </TableCell>
            <TableCell>
              <Share
                share={c.won}
                unit="games"
                percent
                compact
                className="max-sm:whitespace-normal"
              />
            </TableCell>
            {open && (
              <TableCell>
                {c.open_picked && c.open_picked.total > 0 ? (
                  <Share
                    share={c.open_picked}
                    unit="games"
                    percent
                    compact
                    className="max-sm:whitespace-normal"
                  />
                ) : (
                  '—'
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function PlayerCard({ p }: { p: Player }) {
  const pool = p.champions.filter((c) => c.games.count > 0)
  const main = pool[0]?.champion
  return (
    <Card asChild className="min-w-0 p-(--g)">
      <section
        aria-label={p.name}
        className="grid gap-x-10 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]"
      >
        {main && (
          <LoadingArt name={main} className="h-80 w-44 rounded-md object-cover max-lg:hidden" />
        )}
        <div className="min-w-0">
          <header>
            <h2 className="flex items-center gap-1 text-section font-semibold">
              <PlayerFlag handle={p.name} />
              {p.name}
              <PlayerRegion handle={p.name} />
            </h2>
            <p className="text-caption text-muted-foreground">
              <span className="capitalize">{p.role ?? 'Role unknown'}</span>
              {p.rookie && ', new to pro'}. Played <Share share={p.played} unit="games" percent />
              {isSmall(p.played) && '. Few games: most picks will be outside this pool'}
            </p>
          </header>
          <div className="mt-4 border-t border-border pt-3">
            <SubHead>Champions, in pro games</SubHead>
            <Pool player={p.name} list={pool} open />
            {main && (
              <div className="mt-3">
                <LaneLeaders champion={main} role={p.role} label={`${main} answers`} />
              </div>
            )}
          </div>
          {!!p.levels?.length && (
            <div className="mt-4 border-t border-border pt-3">
              <SubHead>Level times, beside the role in their league</SubHead>
              <div data-few={fewKey('games')}>
                <LevelTimes
                  label={`Level times of ${p.name}`}
                  rows={[{ key: p.name, levels: p.levels }]}
                />
              </div>
            </div>
          )}
          {!!p.before?.length && (
            <div className="mt-4 border-t border-border pt-3">
              <SubHead>With other teams before this lineup, history only</SubHead>
              <Pool player={p.name} list={p.before} elsewhere />
            </div>
          )}
        </div>
        {!!p.traits?.length && (
          <div
            data-few={fewKey('games')}
            className="min-w-0 border-t border-border pt-4 lg:col-span-full"
          >
            <TraitList traits={p.traits} />
          </div>
        )}
      </section>
    </Card>
  )
}
