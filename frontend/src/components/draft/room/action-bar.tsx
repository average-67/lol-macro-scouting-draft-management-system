import type { ReactNode } from 'react'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

type ActionBarProps = {
  title: string
  strong?: boolean
  note?: ReactNode
  tip?: TipData
  children?: ReactNode
}

export const ActionBar = ({ title, strong, note, tip, children }: ActionBarProps) => (
  <div className="grid min-h-[calc(var(--text-kpi--line-height)+var(--text-caption--line-height)+3.75rem)] grid-cols-1 content-center justify-items-center gap-1 text-center">
    <p
      aria-live="polite"
      className={cn(
        strong ? 'text-kpi font-bold' : 'text-section font-medium text-muted-foreground',
        'leading-(--text-kpi--line-height) whitespace-nowrap',
      )}
    >
      {title}
    </p>
    <p
      className="min-h-(--text-caption--line-height) max-w-full truncate text-caption text-muted-foreground xl:max-w-[calc(100%+4.5rem)]"
      {...tipOn(tip)}
    >
      {note}
    </p>
    {children && <div className="mt-1 flex h-12 w-full gap-2 sm:w-64">{children}</div>}
  </div>
)

export const ACTION = 'h-12 flex-1 justify-center text-lg font-bold'
