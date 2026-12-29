import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import type { ChampionCount } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { ChampionName, TeamName } from '@/components/shared/names'
import { Note, Part } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { shareTip } from '@/lib/stats/tip'

type CountsProps = {
  rows: ChampionCount[]
  by: { slug: string; name: string }
  into: { slug: string; name: string }
}

export function Counts({ rows, by, into }: CountsProps) {
  const title = `${by.name} picks against ${into.name}`
  return (
    <Part
      title={
        <>
          <TeamName slug={by.slug} /> picks
        </>
      }
    >
      {rows.length === 0 ? (
        <Note>Too few games to show in this window.</Note>
      ) : (
        <Table label={title}>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.champion}
                data-tip={shareTip(r.champion, r.rate, undefined, 'meetings')}
              >
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <ChampionIcon name={r.champion} />
                    <ChampionName name={r.champion} of={by.slug} />
                  </span>
                </TableCell>
                <TableCell>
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
