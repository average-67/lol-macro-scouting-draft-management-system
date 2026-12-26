import { Link } from '@tanstack/react-router'
import type { AccuracyKind } from '@/api/generated'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { Tip } from './hint'
import { cn } from '@/lib/utils'
import { heldLine, RESULT_WORD } from '@/lib/text/verdict'

/** "Tested", "History only" or "Too few games" for one call, with how often it held on unseen games. */
export function Holds({ kind, className }: { kind: AccuracyKind; className?: string }) {
  const row = useAccuracyRow(kind)
  if (!row) return null
  const line = heldLine(row)
  return (
    <Tip tip={line ? line.charAt(0).toUpperCase() + line.slice(1) : undefined}>
      <Link
        to="/accuracy"
        hash={row.result === 'too_few_games' ? undefined : kind}
        className={cn(
          'text-caption max-md:inline-flex max-md:min-h-11 max-md:items-center',
          row.result === 'holds_up' ? 'text-foreground' : 'text-faint',
          className,
        )}
      >
        {RESULT_WORD[row.result]}
      </Link>
    </Tip>
  )
}
