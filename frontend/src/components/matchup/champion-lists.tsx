import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import type { ChampionCount } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { usePick } from '@/hooks/use-pick'
import { Note, Part } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { shareTip } from '@/lib/stats/tip'

export function Counts({ title, rows }: { title: string; rows: ChampionCount[] }) {
  const { pick } = usePick()
  return (
    <Part title={title}>
      {rows.length === 0 ? (
        <Note>Too few games to show in this window.</Note>
      ) : (
        <Table>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.champion}
                data-tip={shareTip(r.champion, r.rate, undefined, 'meetings')}
                className={`row-live h-9 ${pick === r.champion ? 'bg-accent-tint' : ''}`}
              >
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <PickIcon kind="champion" name={r.champion} />
                    {r.champion}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Share share={r.rate} unit="games" percent compact />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Part>
  )
}
