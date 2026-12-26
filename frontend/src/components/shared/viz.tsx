import { useState, type ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { pct, xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import type { GlyphName } from '@/lib/game/glyphs'
import { Glyph } from './glyph'
import { Tip } from './hint'
import { Share as ShareText } from './share'
import { Card } from '@/components/ui/card'

export const HATCH = 'repeating-linear-gradient(45deg, var(--chart-2) 0 3px, transparent 3px 6px)'

export const KpiStrip = ({ children }: { children: ReactNode }) => (
  <div className="mt-(--g) grid grid-cols-2 gap-(--g) lg:grid-flow-col lg:auto-cols-fr [&>:only-child]:col-span-2">
    {children}
  </div>
)

export function Kpi({
  mark,
  label,
  rate,
  league,
  leaguePct,
  note,
  baseline,
  unit,
}: {
  mark?: GlyphName
  label: ReactNode
  rate: Share
  league?: Share
  leaguePct?: number
  note?: ReactNode
  baseline?: string
  unit?: string
}) {
  const name = baseline ?? 'league'
  const lg = leaguePct ?? (league && !isSmall(league) ? Math.round(pct(league)) : undefined)
  const small = isSmall(rate)
  const delta = lg !== undefined && !small ? Math.round(pct(rate)) - Math.round(lg) : undefined
  const empty = rate.total === 0
  return (
    <Card className="shadow-1 p-4">
      <div className="flex min-h-6 items-start justify-between gap-2 text-label text-muted-foreground">
        {label}
        {mark && <Glyph name={mark} className="size-6 shrink-0 text-brand" />}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {empty ? (
          <ShareText share={rate} unit="games" />
        ) : small ? (
          <span className="text-kpi leading-none font-semibold text-faint">{xOfN(rate, unit)}</span>
        ) : (
          <>
            <span className="text-kpi leading-none font-semibold">{Math.round(pct(rate))}%</span>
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
      <div className="mt-(--g) text-label text-faint">{delta ?? note}</div>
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
