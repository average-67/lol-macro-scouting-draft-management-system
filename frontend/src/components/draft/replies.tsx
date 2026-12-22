import type { AccuracyKind, After, StepOptions } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { ChampionIcon } from '@/components/shared/champion-icon'

function List({ title, rows, kind }: { title: string; rows: After[]; kind: AccuracyKind }) {
  return (
    <div className="mt-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-label text-muted-foreground">{title}</h3>
        <Holds kind={kind} />
      </div>
      <ul className="mt-1 divide-y divide-border border-y border-border">
        {rows.map((r) => (
          <li key={r.champion} className="flex items-center gap-2.5 py-1.5">
            <ChampionIcon name={r.champion} size={28} />
            <span className="min-w-0 flex-1 truncate font-medium">{r.champion}</span>
            <Share share={r.rate} className="text-label" unit="games" percent />
          </li>
        ))}
      </ul>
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
      <h2 className="text-section font-semibold">Usual replies</h2>
      {pick.length > 0 && (
        <List title="Right after their last pick" rows={pick} kind="pick_reply" />
      )}
      {action.length > 0 && (
        <List title="Right after the previous draft action" rows={action} kind="ban_shield" />
      )}
    </div>
  )
}
