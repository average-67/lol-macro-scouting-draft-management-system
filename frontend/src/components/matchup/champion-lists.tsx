import type { ChampionCount } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { usePick } from '@/hooks/use-pick'
import { Share } from '@/components/shared/share'
import { shareTip } from '@/lib/stats/tip'

export function Counts({ title, rows }: { title: string; rows: ChampionCount[] }) {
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
                  <Share share={r.rate} unit="games" percent compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
