import type { HistoryHow, Share } from '@/api/generated'
import { HistoryPopover } from '@/components/shared/history-popover'
import { PickIcon } from '@/components/shared/pick-icon'
import { greyClass } from '@/lib/stats/count'
import { isSmall, pct } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'

export type Tile = {
  champion: string
  share: Share
  /** The league's share: a tick on the bar and a line in the tooltip. */
  league?: Share
  /** What the share counts: it names the games popover and picks its games. */
  how: Exclude<HistoryHow, 'first_clear'>
}

const VERB: Record<Tile['how'], string> = {
  picked: 'picked',
  banned: 'banned',
  first_picked: 'first picked',
  banned_against: 'banned against them:',
}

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
  return (
    <li
      data-tip={tip(
        t.champion,
        `${capitalise(VERB[t.how].replace(':', ''))} in ${gamesLine(t.share)}`,
        againstLine(t.share, t.league),
      )}
      data-small={isSmall(t.share) || undefined}
      className={cn(
        'row-live -my-1 grid w-[4.5rem] justify-items-center gap-1 rounded-sm py-1',
        greyClass(t.share),
      )}
    >
      <PickIcon kind="champion" name={t.champion} size={40} />
      <TileBar share={t.share} league={t.league} tone={tone} />
      <HistoryPopover
        title={`Games ${VERB[t.how]} ${t.champion}`}
        extra={{ champion: t.champion, how: t.how }}
      >
        <span className="text-caption tabular-nums">
          {t.share.count} of {t.share.total}
        </span>
      </HistoryPopover>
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
