import type { HabitsOut } from '@/api/generated'
import { DraftDetail } from './draft-detail'
import { TargetBans } from './habits-extra'

export function TheirDraft({ h }: { h: HabitsOut }) {
  return (
    <section aria-label="Their draft" className="mt-8">
      <TargetBans h={h} />
      <details className="group mt-6 border-t border-border pt-4">
        <summary className="cursor-pointer text-section font-semibold">
          More on their draft: record, how they open, champion pool
        </summary>
        <DraftDetail h={h} />
      </details>
    </section>
  )
}
