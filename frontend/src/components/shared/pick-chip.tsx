import { X } from 'lucide-react'
import { usePick } from '@/hooks/use-pick'
import { ChampionIcon } from './champion-icon'

/** The picked champion as a chip like the filters'; its cross removes `pick` alone. */
export function PickChip() {
  const { pick, setPick } = usePick()
  if (!pick) return null
  return (
    <button
      type="button"
      aria-label={`Clear ${pick} filter`}
      onClick={() => setPick(undefined)}
      className="soft-in flex min-h-[30px] w-fit items-center gap-2 rounded-md border border-brand bg-card pr-2 text-label font-medium tinted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ChampionIcon name={pick} size={28} className="rounded-r-none" />
      {pick}
      <X aria-hidden className="size-3 text-faint" />
    </button>
  )
}
