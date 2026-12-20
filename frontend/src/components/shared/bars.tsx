import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { isSmall, pct, xOfN } from '@/lib/stats/count'
import { capitalise } from '@/lib/text/format'
import { Tip } from './hint'
import { Share as ShareText } from './count'
import { HATCH } from './viz'

export type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  rate?: Share
  /** Alias of `rate`, the name the VALORANT app uses. */
  share?: Share
  ref?: Share | number
  refLabel?: string
  hint?: string
  sub?: ReactNode
}

const tickOf = (ref: BarItem['ref']) =>
  typeof ref === 'number' ? ref : ref && ref.total > 0 ? pct(ref) : undefined

const labelOf = (it: BarItem) => (
  <>
    {it.icon}
    <span
      className="min-w-0 break-words"
      title={typeof it.label === 'string' ? it.label : undefined}
    >
      {it.label}
    </span>
  </>
)

export function BarList({
  items,
  refName = 'league',
  tone = 'chart-1',
  hl,
  onPick,
  onHover,
}: {
  items: BarItem[]
  refName?: string
  tone?: 'chart-1' | 'chart-3'
  /** Key of the row to mark as picked. */
  hl?: string
  /** Rows become buttons that call this with their key. */
  onPick?: (key: string) => void
  onHover?: (key?: string) => void
}) {
  return (
    <ul className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-x-3 gap-y-2.5 max-sm:grid-cols-[minmax(0,7.5rem)_1fr_6.5rem] max-sm:gap-x-2">
      {items.map((it) => {
        const r = (it.share ?? it.rate)!
        const has = r.total > 0
        const tick = tickOf(it.ref)
        const tip = `${it.hint ?? ''}${has ? `${Math.round(pct(r))}%, ${xOfN(r)}${isSmall(r) ? ', few games' : ''}` : 'none in this window'}${
          tick !== undefined ? `, ${refName} ${Math.round(tick)}%` : ''
        }`
        return (
          <Tip key={it.key} tip={tip}>
            <li
              onPointerEnter={onHover && (() => onHover(it.key))}
              onPointerLeave={onHover && (() => onHover(undefined))}
              className={`col-span-3 grid grid-cols-subgrid items-center px-1.5 py-1 max-sm:px-0 ${hl === it.key ? 'bg-accent-tint' : ''}`}
            >
              {onPick ? (
                <button
                  type="button"
                  aria-pressed={hl === it.key}
                  onClick={() => onPick(it.key)}
                  className="flex min-w-0 items-center gap-2 rounded-sm text-left leading-tight focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {labelOf(it)}
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-2 leading-tight">{labelOf(it)}</span>
              )}
              <span className="relative h-2 rounded-full bg-track">
                {has && (
                  <span
                    className="bar-fill absolute inset-y-0 left-0 block rounded-full"
                    style={{
                      width: `${pct(r)}%`,
                      background: isSmall(r) ? HATCH : `var(--${tone})`,
                    }}
                  />
                )}
                {tick !== undefined && (
                  <span
                    aria-hidden
                    className="absolute -inset-y-1 w-0.5 bg-foreground"
                    style={{ left: `${tick}%` }}
                  />
                )}
              </span>
              <span className="text-right sm:min-w-[7.5rem] max-sm:[&_.xn]:inline-block">
                <ShareText value={r} className="max-sm:whitespace-normal" />
                {it.sub}
              </span>
            </li>
          </Tip>
        )
      })}
      {items.some((it) => tickOf(it.ref) !== undefined) && (
        <li className="col-span-3 flex items-center gap-2 px-1.5 text-caption text-faint max-sm:px-0">
          <span aria-hidden className="h-3 w-0.5 bg-foreground" /> {capitalise(refName)}
        </li>
      )}
    </ul>
  )
}

export function CompareBars({
  name,
  them,
  league,
  fmt,
  n,
  note,
}: {
  name: ReactNode
  them: number
  league: number
  fmt: (v: number) => string
  n: ReactNode
  note?: ReactNode
}) {
  const max = Math.max(them, league, 1e-9)
  return (
    <li title={`Them ${fmt(them)}, league ${fmt(league)}`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">{n}</span>
      </div>
      {(
        [
          ['Them', them, 'var(--chart-1)'],
          ['League', league, 'var(--chart-3)'],
        ] as const
      ).map(([who, v, colour]) => (
        <div
          key={who}
          className="mt-1 grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-label"
        >
          <span className="text-muted-foreground">{who}</span>
          <span className="block h-2 rounded-[2px] bg-track">
            <span
              className="bar-fill block h-full"
              style={{ width: `${(100 * v) / max}%`, background: colour }}
            />
          </span>
          <span className="text-right font-medium">{fmt(v)}</span>
        </div>
      ))}
      {note && <div className="mt-1 text-label text-faint">{note}</div>}
    </li>
  )
}
