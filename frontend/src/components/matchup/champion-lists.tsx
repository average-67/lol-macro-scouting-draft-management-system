import type { ReactNode } from 'react'
import type { ChampionCount } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { usePick } from '@/hooks/use-pick'
import { BannedPick } from './banned-pick'
import { Share } from '@/components/shared/share'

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
  const { pick } = usePick()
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
                <tr
                  key={r.champion}
                  className={`h-9 border-b border-border ${pick === r.champion ? 'bg-accent-tint' : ''}`}
                >
                  <td>
                    <span className="flex items-center gap-2.5">
                      {banned ? (
                        <BannedPick name={r.champion} />
                      ) : (
                        <PickIcon kind="champion" name={r.champion} />
                      )}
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
        ))}
    </div>
  )
}
