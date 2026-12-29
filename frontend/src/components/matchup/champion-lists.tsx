import type { ChampionCount } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { usePick } from '@/hooks/use-pick'
import { SubHead } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Table } from '@/components/ui/table'
import { shareTip } from '@/lib/stats/tip'

export function Counts({ title, rows }: { title: string; rows: ChampionCount[] }) {
  const { pick } = usePick()
  return (
    <div>
      <SubHead>{title}</SubHead>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Too few games to show in this window.</p>
      ) : (
        <Table label={title}>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.champion}
                data-tip={shareTip(r.champion, r.rate, undefined, 'meetings')}
                className={`row-live ${pick === r.champion ? 'bg-accent-tint' : ''}`}
              >
                <td>
                  <span className="flex items-center gap-2.5">
                    <PickIcon kind="champion" name={r.champion} />
                    {r.champion}
                  </span>
                </td>
                <td>
                  <Share share={r.rate} unit="games" percent compact />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  )
}
