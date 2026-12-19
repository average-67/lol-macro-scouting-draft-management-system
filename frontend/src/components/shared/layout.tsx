import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type Line = { lead: string; rest?: ReactNode }

export function Verdict({
  lines,
  empty = 'No clear pattern in this window.',
  compact,
  attn = 'verdict',
}: {
  lines: Line[]
  empty?: string
  compact?: boolean
  attn?: string
}) {
  return (
    <Card
      asChild
      className={cn('relative mt-[18px] overflow-hidden shadow-1', compact ? 'px-5 py-4' : 'p-6')}
    >
      <section data-attn={attn}>
        {lines.length === 0 ? (
          <p className="relative max-w-[65ch] text-section font-semibold">{empty}</p>
        ) : (
          <ol className={cn('relative space-y-3', !compact && 'max-w-[62%] max-sm:max-w-none')}>
            {lines.map((l, i) => (
              <li key={l.lead} className="max-w-[65ch]">
                <div
                  className={cn(
                    'font-semibold',
                    i === 0 &&
                      (compact
                        ? 'text-page'
                        : 'text-[22px] leading-7 tracking-[-0.01em] sm:text-answer sm:leading-[38px]'),
                  )}
                >
                  {l.lead}
                </div>
                {l.rest && <div className="mt-0.5 text-muted-foreground">{l.rest}</div>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </Card>
  )
}

export const KpiStrip = ({ children }: { children: ReactNode }) => (
  <div className="mt-[18px] grid grid-cols-2 gap-[18px] lg:grid-flow-col lg:auto-cols-fr">
    {children}
  </div>
)

export const Grid2 = ({ children }: { children: ReactNode }) => (
  <div className="mt-[18px] grid grid-cols-[minmax(0,1fr)] items-start gap-[18px] xl:grid-cols-2">
    {children}
  </div>
)

export function Block({
  title,
  sub,
  children,
  className,
  aside,
  attn,
}: {
  title?: string
  sub?: ReactNode
  children: ReactNode
  className?: string
  aside?: ReactNode
  attn?: string
}) {
  const heading = title && <h2 className="text-base font-bold">{title}</h2>
  return (
    <Card
      asChild
      className={cn(
        'min-w-0 shadow-1 px-5 pt-[18px] pb-4 not-print:[contain-intrinsic-block-size:auto_320px] not-print:[content-visibility:auto]',
        className,
      )}
    >
      <section data-attn={attn}>
        {aside ? (
          <div className="flex flex-wrap items-baseline gap-x-2">
            {heading}
            {aside}
          </div>
        ) : (
          heading
        )}
        {sub && <p className="mt-0.5 text-label text-faint">{sub}</p>}
        <div className={cn(title && 'mt-3.5')}>{children}</div>
      </section>
    </Card>
  )
}

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground">{children}</p>
)

export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  describedBy,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
  disabled?: boolean
  describedBy?: string
}) {
  return (
    <ToggleGroup
      value={[value]}
      aria-label={label}
      aria-describedby={disabled ? describedBy : undefined}
      disabled={disabled}
      className={cn('flex flex-wrap gap-1', disabled && 'opacity-60')}
    >
      {options.map(([v, text]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          onClick={() => onChange(v)}
          className={cn(
            'rounded-chip border px-2 py-1 font-label text-label font-medium focus-visible:outline-2 focus-visible:outline-ring',
            value === v
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input text-muted-foreground hover:text-foreground',
            disabled && 'cursor-not-allowed',
          )}
        >
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
