import type { ReactNode } from 'react'
import { usePick } from '@/hooks/use-pick'
import { cn } from '@/lib/utils'
import { ChampionIcon } from './champion-icon'

export type PickIconProps = {
  kind: 'champion' | 'agent' | 'ability'
  name: string
  size?: number
  count?: ReactNode
  banned?: boolean
  className?: string
}

/** A champion icon that is the filter control: click or Enter picks it, again clears it. LoL draws champions only. */
export function PickIcon({ name, size = 24, count, banned, className }: PickIconProps) {
  const { pick, toggle } = usePick()
  const on = pick === name
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Filter by ${name}`}
      onClick={() => toggle(name)}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-sm p-0.5 pointer-coarse:min-h-10 pointer-coarse:min-w-10 pointer-coarse:justify-center hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
        on && 'bg-accent-tint',
        className,
      )}
    >
      <ChampionIcon name={name} size={size} banned={banned} />
      {count}
    </button>
  )
}
