import type { ChampionCount } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { ChampionName, TeamName } from '@/components/shared/names'
import { SubHead } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Table } from '@/components/ui/table'
import { shareTip } from '@/lib/stats/tip'

type CountsProps = {
  rows: ChampionCount[]
  by: { slug: string; name: string }
  into: { slug: string; name: string }
}

export function Counts({ rows, by, into }: CountsProps) {
  const title = `${by.name} picks against ${into.name}`
  return (
    <div>
      <SubHead>
        <TeamName slug={by.slug} /> picks against <TeamName slug={into.slug} />
      </SubHead>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Too few games to show in this window.</p>
      ) : (
        <Table label={title}>
          <tbody>
            {rows.map((r) => (
              <tr key={r.champion} data-tip={shareTip(r.champion, r.rate, undefined, 'meetings')}>
                <td>
                  <span className="flex items-center gap-2.5">
                    <ChampionIcon name={r.champion} />
                    <ChampionName name={r.champion} of={by.slug} />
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
