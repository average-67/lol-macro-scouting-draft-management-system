import type { ChampionCount } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { usePick } from '@/hooks/use-pick'
import { HistoryPopover } from '@/components/shared/history-popover'
import { Share } from '@/components/shared/share'
import { shareTip } from '@/lib/stats/tip'

export function Counts({
  title,
  rows,
  opponent,
}: {
  title: string
  rows: ChampionCount[]
  /** The other side of these meetings, by slug: a count opens the games against it. */
  opponent: string
}) {
  const { pick } = usePick()
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Too few games to show in this window.</p>
      ) : (
        <table className="w-full border-collapse">
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.champion}
                data-tip={shareTip(r.champion, r.rate, undefined, 'meetings')}
                className={`row-live h-9 border-b border-border ${pick === r.champion ? 'bg-accent-tint' : ''}`}
              >
                <td>
                  <span className="flex items-center gap-2.5">
                    <PickIcon kind="champion" name={r.champion} />
                    {r.champion}
                  </span>
                </td>
                <td className="text-right">
                  <HistoryPopover
                    title={`Meetings with ${r.champion}`}
                    extra={{ opponent, champion: r.champion, how: 'picked' }}
                  >
                    <Share share={r.rate} unit="games" percent compact />
                  </HistoryPopover>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
