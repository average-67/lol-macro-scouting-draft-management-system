import { ChampionIcon } from '@/components/shared/champion-icon'
import { usePick } from '@/hooks/use-pick'
import { cn } from '@/lib/utils'

/** PickIcon with the ban mark: PickIcon has no `banned` prop yet. */
export function BannedPick({ name, size = 24 }: { name: string; size?: number }) {
  const { pick, toggle } = usePick()
  const on = pick === name
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Filter by ${name}`}
      onClick={() => toggle(name)}
      className={cn(
        'inline-flex rounded-sm p-0.5 focus-visible:outline-2 focus-visible:outline-ring',
        on && 'bg-accent-tint',
      )}
    >
      <ChampionIcon name={name} size={size} banned />
    </button>
  )
}
