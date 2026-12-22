import type { ChampionStat } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { banRows, type Gone } from '@/lib/draft/ban-impact'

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
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="ban-effect" className="text-section font-semibold">
          What if we ban it?
        </h2>
        <Holds kind="ban_impact" />
      </div>
      <p className="text-label text-muted-foreground">
        Games {name} won with it banned, and with it open. A record, not a forecast.
      </p>
      <ul className="mt-1.5 divide-y divide-border border-y border-border">
        {rows.map(({ champion, impact }) => (
          <li key={champion}>
            <button
              type="button"
              onClick={() => onBan(champion)}
              className="row-live flex w-full items-center gap-2.5 py-1.5 text-left"
            >
              <ChampionIcon name={champion} size={36} banned />
              <span className="min-w-0 flex-1 truncate font-medium">{champion}</span>
              <span className="grid grid-cols-[auto_auto] gap-x-2 text-label">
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
