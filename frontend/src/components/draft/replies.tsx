import type { AccuracyKind, After, StepOptions } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { BarList } from '@/components/shared/bars'
import { SubHead } from '@/components/shared/layout'
import { ChampionIcon } from '@/components/shared/champion-icon'

function List({ title, rows, kind }: { title: string; rows: After[]; kind: AccuracyKind }) {
  return (
    <div className="mt-2">
      <div className="flex items-baseline justify-between gap-2">
        <SubHead>{title}</SubHead>
        <Holds kind={kind} />
      </div>
      <BarList
        stacked
        unit="games"
        label={title}
        items={rows.map((r) => ({
          key: r.champion,
          label: r.champion,
          icon: <ChampionIcon name={r.champion} size={28} />,
          share: r.rate,
        }))}
      />
    </div>
  )
}

/** The picks the team made right after the enemy's last pick, and after the previous draft action, in its current event. */
export function Replies({ o }: { o: StepOptions }) {
  const pick = o.after_pick ?? []
  const action = o.after_action ?? []
  if (o.kind !== 'pick' || (pick.length === 0 && action.length === 0)) return null
  return (
    <div className="mt-3">
      <SubHead>Usual replies</SubHead>
      {pick.length > 0 && (
        <List title="Right after their last pick" rows={pick} kind="pick_reply" />
      )}
      {action.length > 0 && (
        <List title="Right after the previous draft action" rows={action} kind="ban_shield" />
      )}
    </div>
  )
}
