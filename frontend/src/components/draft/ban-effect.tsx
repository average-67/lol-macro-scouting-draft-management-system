import type { ChampionStat } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/share'
import { banRows, type Gone } from '@/lib/draft/ban-impact'
import { gamesLine, tip } from '@/lib/stats/tip'

type BanEffectProps = {
  champions: ChampionStat[]
  gone: Gone
  name: string
  onBan: (champion: string) => void
}

export function BanEffect({ champions, gone, name, onBan }: BanEffectProps) {
  const rows = banRows(champions, gone).slice(0, 4)
  if (rows.length === 0) return null
  return (
    <section aria-labelledby="ban-effect">
      <h2 id="ban-effect" className="text-section font-semibold">
        What if we ban it?
      </h2>
      <p className="text-label text-muted-foreground">
        Games {name} won with it banned, and with it open. One team's record: across the league a
        ban changes little.
      </p>
      <ul className="mt-1.5 divide-y divide-border border-y border-border">
        {rows.map(({ champion, impact }) => (
          <li key={champion}>
            <button
              type="button"
              data-tip={tip(
                `Ban ${champion}?`,
                `With it banned they won ${gamesLine(impact.banned)}`,
                `With it open they won ${gamesLine(impact.open)}`,
              )}
              onClick={() => onBan(champion)}
              className="row-live flex w-full items-center gap-2.5 py-1.5 text-left"
            >
              <ChampionIcon name={champion} size={36} banned />
              <span className="min-w-0 flex-1 truncate font-medium">{champion}</span>
              <span className="grid grid-cols-[auto_8.5rem] gap-x-2 text-label">
                <span className="text-muted-foreground">Banned</span>
                <Share share={impact.banned} unit="games" percent />
                <span className="text-muted-foreground">Open</span>
                <Share share={impact.open} unit="games" percent />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
