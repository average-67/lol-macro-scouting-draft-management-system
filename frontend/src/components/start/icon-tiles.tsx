import type { HistoryParams, Share } from '@/api/generated'
import { GamesPopover } from '@/components/shared/games-popover'
import { PickIcon } from '@/components/shared/pick-icon'
import { greyClass, pct, xOfN } from '@/lib/stats/count'
import { useHistoryGames } from '@/hooks/use-history-games'
import { cn } from '@/lib/utils'

export type Tile = {
  champion: string
  share: Share
  /** The league's share: a tick on the bar and a line in the tooltip. */
  league?: Share
  /** Words for the games popover title, e.g. "banned". */
  verb?: string
  /** Extra history params for the popover (default: the champion). */
  games?: HistoryParams
}

const pctOf = (s: Share) => Math.round(pct(s))

/** The share's own bar: team fill, league tick. Under 8 games it is greyed by the tile. */
export function TileBar({
  share,
  league,
  tone,
}: Pick<Tile, 'share' | 'league'> & { tone: string }) {
  return (
    <span aria-hidden className="relative block h-1.5 w-full rounded-full bg-track">
      <span
        className={cn('absolute inset-y-0 left-0 rounded-full', tone)}
        style={{ width: `${pct(share)}%` }}
      />
      {league && league.total > 0 && (
        <span
          className="absolute -inset-y-0.5 w-0.5 bg-foreground"
          style={{ left: `${pct(league)}%` }}
        />
      )}
    </span>
  )
}

function ChampionTile({ t, tone }: { t: Tile; tone: string }) {
  const load = useHistoryGames(t.games ?? { champion: t.champion })
  const tip = `${t.champion}: ${pctOf(t.share)}%, ${xOfN(t.share)}${t.league && t.league.total > 0 ? `. League ${pctOf(t.league)}% (${xOfN(t.league)})` : ''}`
  return (
    <li
      title={tip}
      data-small={t.share.total < 8 || undefined}
      className={cn('grid w-[4.5rem] justify-items-center gap-1', greyClass(t.share))}
    >
      <PickIcon kind="champion" name={t.champion} size={40} />
      <TileBar share={t.share} league={t.league} tone={tone} />
      <GamesPopover load={load} title={`Games ${t.verb ?? 'with'} ${t.champion}`}>
        <span className="text-caption tabular-nums">
          {t.share.count}/{t.share.total}
        </span>
      </GamesPopover>
      <span className="max-w-full truncate text-caption text-muted-foreground">{t.champion}</span>
    </li>
  )
}

/** Champion icon tiles: the icon filters (click sets `pick`), a share bar under it, x/n opens the games. */
export function IconTiles({
  items,
  label,
  tone = 'bg-primary',
}: {
  items: Tile[]
  label: string
  tone?: string
}) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-3 gap-y-4">
      {items.map((t) => (
        <ChampionTile key={t.champion} t={t} tone={tone} />
      ))}
    </ul>
  )
}
