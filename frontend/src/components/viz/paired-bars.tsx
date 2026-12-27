import type { Share } from '@/api/generated'
import { pct } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { shareText } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'

export type PairedRow = { key: string; label: string; with: Share; without: Share }

function Bar({ name, s, unit, tone }: { name: string; s: Share; unit: string; tone: string }) {
  return (
    <span className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[5.5rem_1fr_auto]">
      <span className="text-caption text-muted-foreground">{name}</span>
      <span className="h-2 rounded-full bg-track max-sm:order-1 max-sm:col-span-full">
        <span className={`block h-full rounded-full ${tone}`} style={{ width: `${pct(s)}%` }} />
      </span>
      <span className="text-right tabular-nums">{shareText(s, unit)}</span>
    </span>
  )
}

export function PairedBars({
  rows,
  unit = 'games',
  withLabel = 'With',
  withoutLabel = 'Without',
  label,
}: {
  rows: PairedRow[]
  unit?: string
  withLabel?: string
  withoutLabel?: string
  label: string
}) {
  return (
    <ul aria-label={label} className="grid gap-4">
      {rows.map((r) => (
        <li
          key={r.key}
          data-tip={tip(
            r.label,
            `${withLabel}: ${gamesLine(r.with, unit)}`,
            `${withoutLabel}: ${gamesLine(r.without, unit)}`,
          )}
          className="row-live -m-1.5 grid gap-1 rounded-sm p-1.5"
        >
          <span>{r.label}</span>
          <span className={`grid gap-1 ${greyClass(r.with)}`}>
            <Bar name={withLabel} s={r.with} unit={unit} tone="bg-primary" />
          </span>
          <span className={`grid gap-1 ${greyClass(r.without)}`}>
            <Bar name={withoutLabel} s={r.without} unit={unit} tone="bg-chart-2" />
          </span>
        </li>
      ))}
    </ul>
  )
}
