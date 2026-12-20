import { usePick } from '@/hooks/use-pick'

/** "Showing: Ahri, Clear" under the filter row; only when a pick is set. Clear removes `pick` alone. */
export function PickChip() {
  const { pick, setPick } = usePick()
  if (!pick) return null
  return (
    <p className="flex items-center gap-2 text-label text-muted-foreground">
      <span>
        Showing: <span className="font-medium text-foreground">{pick}</span>
      </span>
      <button
        type="button"
        aria-label={`Clear ${pick} filter`}
        onClick={() => setPick(undefined)}
        className="rounded-sm underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        Clear
      </button>
    </p>
  )
}
