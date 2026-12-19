import { ChevronsUpDown } from 'lucide-react'
import { useId } from 'react'
import type { OffReason } from '@/hooks/page-scope'
import { cn } from '@/lib/utils'
import { useTeamDialog } from './team-dialog'
import { TeamTag } from './team-tag'

export function TeamField({
  label,
  value,
  onPick,
  exclude,
  disabled,
  reason,
  title,
  off,
}: {
  label: string
  value: string
  onPick: (slug: string) => void
  exclude?: string
  disabled?: boolean
  reason?: string
  title?: string
  off?: OffReason
}) {
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === value)
  const id = useId()
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span id={`${id}-l`}>{label}</span>
      <button
        id={`${id}-b`}
        type="button"
        aria-disabled={disabled}
        aria-describedby={disabled ? reason : undefined}
        aria-labelledby={`${id}-l ${id}-b`}
        onClick={() =>
          !disabled &&
          ask({
            title: title ?? `Choose ${label.toLowerCase()}`,
            current: value,
            exclude,
            off,
            onPick,
          })
        }
        className={cn(
          'flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 text-foreground focus-visible:outline-2 focus-visible:outline-ring',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        {value ? (
          <>
            <TeamTag tag={now?.tag ?? value} />
            <span>{now?.name ?? value}</span>
          </>
        ) : (
          <span className="text-muted-foreground">Pick a team</span>
        )}
        <ChevronsUpDown aria-hidden className="size-3.5 text-faint" />
      </button>
    </div>
  )
}
