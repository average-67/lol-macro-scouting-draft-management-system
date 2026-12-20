import type { ReactNode } from 'react'
import type { ChampionCount } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/count'

export function Counts({
  title,
  rows,
  banned,
  children,
}: {
  title: string
  rows: ChampionCount[]
  banned?: boolean
  children?: ReactNode
}) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      {children ??
        (rows.length === 0 ? (
          <p className="text-muted-foreground">Too few games to show in this window.</p>
        ) : (
          <table className="w-full border-collapse">
            <tbody>
              {rows.map((r) => (
                <tr key={r.champion} className="h-9 border-b border-border">
                  <td>
                    <span className="flex items-center gap-2.5">
                      <ChampionIcon name={r.champion} banned={banned} />
                      {r.champion}
                    </span>
                  </td>
                  <td className="text-right">
                    <Share value={r.rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
    </div>
  )
}
