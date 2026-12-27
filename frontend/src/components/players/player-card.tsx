import type { HistoryParams, Player, PoolChampion } from '@/api/generated'
import { LoadingArt } from '@/components/shared/champion-icon'
import { HistoryPopover } from '@/components/shared/history-popover'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { LevelTimes } from '@/components/shared/level-times'
import { PickIcon } from '@/components/shared/pick-icon'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { TableWrap } from '@/components/shared/viz'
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

type CountProps = {
  share: PoolChampion['games']
  title: string
  extra: HistoryParams
  plain?: boolean
}

function GameCount({ share, title, extra, plain }: CountProps) {
  const text = <Share share={share} unit="games" percent compact />
  return plain ? (
    text
  ) : (
    <HistoryPopover title={title} extra={extra}>
      {text}
    </HistoryPopover>
  )
}

/** `elsewhere`: games for other teams, which this team's history cannot list. */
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
                <GameCount
                  share={c.games}
                  title={`${player} on ${c.champion}`}
                  extra={{ player, champion: c.champion }}
                  plain={elsewhere}
                />
              </TableCell>
              <TableCell className="text-right">
                <GameCount
                  share={c.won}
                  title={`${player} won on ${c.champion}`}
                  extra={{ player, champion: c.champion, result: 'won' }}
                  plain={elsewhere}
                />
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

const HEADING = 'mb-2 text-label font-medium text-muted-foreground'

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
            <h3 className={HEADING}>Champions, in pro games</h3>
            <Pool player={p.name} list={pool} open />
            {main && (
              <div className="mt-3">
                <LaneLeaders champion={main} role={p.role} label={`${main} answers`} />
              </div>
            )}
          </div>
          {!!p.levels?.length && (
            <div className="mt-4 border-t border-border pt-3">
              <h3 className={HEADING}>Level times, beside the role in their league</h3>
              <LevelTimes
                label={`Level times of ${p.name}`}
                rows={[{ key: p.name, levels: p.levels }]}
              />
            </div>
          )}
          {!!p.before?.length && (
            <div className="mt-4 border-t border-border pt-3">
              <h3 className={HEADING}>With other teams before this lineup, history only</h3>
              <Pool player={p.name} list={p.before} elsewhere />
            </div>
          )}
        </div>
        {!!p.traits?.length && (
          <div className="min-w-0 border-t border-border pt-4 lg:col-span-full">
            <h3 className={HEADING}>
              How they play, beside the role in their league: further right is higher
            </h3>
            <TraitList traits={p.traits} />
          </div>
        )}
      </section>
    </Card>
  )
}
