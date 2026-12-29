import type { HistoryHow, Share } from '@/api/generated'
import { Track } from '@/components/shared/bars'
import { PickIcon } from '@/components/shared/pick-icon'
import { ShareStack } from '@/components/shared/share'
import { greyClass } from '@/lib/stats/count'
import { isSmall, live, pct } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

export type Tile = {
  champion: string
  share: Share
  /** The league's share: a tick on the bar and a line in the tooltip. */
  league?: Share
  how: Exclude<HistoryHow, 'first_clear'>
}

const VERB: Record<Tile['how'], string> = {
  picked: 'Picked',
  banned: 'Banned',
  first_picked: 'First picked',
  banned_against: 'Banned against them',
}

function ChampionTile({ t, tone }: { t: Tile; tone: string }) {
  return (
    <li
      data-tip={tip(
        t.champion,
        `${VERB[t.how]} in ${gamesLine(t.share)}`,
        againstLine(t.share, t.league),
      )}
      data-small={isSmall(t.share) || undefined}
      className={cn(
        'row-live -my-1 grid w-[4.5rem] justify-items-center gap-1 rounded-sm py-1',
        greyClass(t.share),
      )}
    >
      <PickIcon kind="champion" name={t.champion} size={40} />
      <Track
        share={t.share}
        line={t.league && live(t.league) ? pct(t.league) : undefined}
        fill={tone}
        className="h-1.5 w-full"
      />
      <ShareStack share={t.share} />
      <span className="max-w-full truncate text-caption text-muted-foreground">{t.champion}</span>
    </li>
  )
}

/** Champion icon tiles: the icon filters (click sets `pick`), a share bar under it, x/n below. */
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
