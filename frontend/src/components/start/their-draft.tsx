import type { HabitsOut } from '@/api/generated'
import { Fold } from '@/components/shared/fold'
import { DraftDetail } from './draft-detail'
import { TargetBans } from './habits-extra'

export function TheirDraft({ h }: { h: HabitsOut }) {
  return (
    <section aria-label="Their draft" className="mt-8">
      <TargetBans h={h} />
      <Fold title="More on their draft: record, how they open, champion pool">
        <DraftDetail h={h} />
      </Fold>
    </section>
  )
}
