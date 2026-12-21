import { useState, type ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { isSmall, pct, xOfN } from '@/lib/stats/count'
import { cn } from '@/lib/utils'
import { Tip } from './hint'
import { Share as ShareText } from './count'
import { TableCell } from '@/components/ui/table'
import { Card } from '@/components/ui/card'

export const HATCH = 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)'

export function Kpi({
  label,
  rate,
  league,
  leaguePct,
  note,
  baseline,
  unit,
}: {
  label: ReactNode
  rate: Share
  league?: Share
  leaguePct?: number
  note?: ReactNode
  baseline?: string
  /** What the share counts, when it is not games. */
  unit?: string
}) {
  const name = baseline ?? 'league'
  const lg = leaguePct ?? (league && !isSmall(league) ? Math.round(pct(league)) : undefined)
  const small = isSmall(rate)
  const delta = lg !== undefined && !small ? Math.round(pct(rate)) - Math.round(lg) : undefined
  const empty = rate.total === 0
  return (
    <Card className="shadow-1 p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {empty ? (
          <ShareText value={rate} />
        ) : (
          <>
            <span className={cn('text-kpi leading-none font-semibold', small && 'text-faint')}>
              {Math.round(pct(rate))}%
            </span>
            <span className="xn">{xOfN(rate, unit)}</span>
          </>
        )}
      </div>
      <div className="relative mt-2 h-1 rounded-full bg-track">
        {!empty && (
          <div
            className="bar-fill absolute inset-y-0 left-0 rounded-full bg-chart-1"
            style={{
              width: `${pct(rate)}%`,
              ...(small ? { background: HATCH } : {}),
            }}
          />
        )}
        {lg !== undefined && (
          <Tip tip={delta === undefined ? `${name} ${Math.round(lg)}%` : undefined}>
            <span className="absolute -top-1 h-3 w-0.5 bg-foreground" style={{ left: `${lg}%` }} />
          </Tip>
        )}
      </div>
      <div className="mt-2 text-label text-faint">
        {delta !== undefined ? (
          <>
            <span className="font-medium text-foreground">
              {delta === 0 ? 'Even' : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} pts`}
            </span>{' '}
            vs {name} {Math.round(lg!)}%
          </>
        ) : small && !empty ? (
          'Few games: no verdict'
        ) : (
          note
        )}
      </div>
    </Card>
  )
}

export function KpiStat({
  label,
  value,
  n,
  delta,
  note,
}: {
  label: string
  value: ReactNode
  n: ReactNode
  delta?: ReactNode
  note?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-card shadow-1 p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-kpi leading-none font-semibold">{value}</span>
        <span className="xn">{n}</span>
      </div>
      <div className="mt-[18px] text-label text-faint">{delta ?? note}</div>
    </div>
  )
}

export function HeatCell({ rate }: { rate: Share }) {
  if (rate.total === 0)
    return (
      <TableCell className="p-0.5">
        <Tip tip="none in this window">
          <div className="grid h-10 place-items-center rounded-sm text-label text-faint">—</div>
        </Tip>
      </TableCell>
    )
  const p = Math.round(pct(rate))
  return (
    <TableCell className="p-0.5">
      <div
        className="grid h-10 place-items-center rounded-sm text-label text-foreground"
        style={
          isSmall(rate)
            ? {
                background:
                  'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)',
              }
            : {
                background: `color-mix(in srgb, var(--chart-1) ${Math.max(8, Math.round(p * 0.45))}%, var(--card))`,
              }
        }
        title={`${p}%, ${xOfN(rate)}${isSmall(rate) ? ', few games' : ''}`}
      >
        <span className="font-medium">{p}%</span>
        <span className="text-caption">
          {rate.count}/{rate.total}
        </span>
      </div>
    </TableCell>
  )
}

export function HeatCellLegend() {
  return (
    <div className="mt-2 flex items-center gap-3 text-caption text-faint">
      <span>0%</span>
      <span
        className="h-2 w-28 rounded-[2px]"
        style={{
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--chart-1) 8%, var(--card)), color-mix(in srgb, var(--chart-1) 45%, var(--card)))',
        }}
      />
      <span>100%</span>
      <span
        className="ml-3 h-2 w-4 rounded-[2px]"
        style={{
          background: 'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)',
        }}
      />
      <span>fewer than 8 games</span>
      <span className="ml-3">— none or hidden</span>
    </div>
  )
}

export function Limited<T>({
  items,
  limit = 10,
  cols,
  children,
}: {
  items: T[]
  limit?: number
  cols: number
  children: (item: T, i: number) => ReactNode
}) {
  const [all, setAll] = useState(false)
  return (
    <>
      {(all ? items : items.slice(0, limit)).map(children)}
      {items.length > limit && (
        <tr>
          <td colSpan={cols} className="pt-2">
            <button
              type="button"
              className="text-label text-brand-2 underline-offset-2 hover:underline"
              onClick={() => setAll(!all)}
            >
              {all ? 'Show fewer' : `Show all ${items.length}`}
            </button>
          </td>
        </tr>
      )}
    </>
  )
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>
}
