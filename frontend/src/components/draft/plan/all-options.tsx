import type { ActionIn, Board, Option, Role } from '@/api/generated'
import { WideArt } from '@/components/shared/pictures/champion-icon'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { LaneLeaders } from '@/components/shared/cards/lane-leaders'
import { type Teams, WhyText } from '@/components/shared/cards/why-text'
import { RoleSplit } from './role-split'
import { SubHead } from '@/components/shared/layout/block'
import { ROLES } from '@/lib/draft/series'
import { capitalise } from '@/lib/text/format'

type AllOptionsProps = {
  b: Board
  teams: Teams
  onAdd: (a: ActionIn, role?: Role | null) => void
}

export function AllOptions({ b, teams, onAdd }: AllOptionsProps) {
  const { next, next_team: team } = b.state
  if (!next || !team || !b.options) return null
  const o = b.options
  const groups: { title: string; items: Option[] }[] =
    o.kind === 'pick'
      ? (o.role_order ?? []).map((r) => ({
          title: ROLES[r],
          items: o.options.filter((x) => x.role === r),
        }))
      : [{ title: 'Bans', items: o.options }]
  const add = (champion: string | null, role?: Role | null) =>
    onAdd({ kind: next.kind, team, champion }, role)
  return (
    <div>
      {groups.map((g) => (
        <div key={g.title} className="mb-4">
          {o.kind === 'pick' && <SubHead>{g.title}</SubHead>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
            {g.items.map((x) => (
              <li
                key={`${x.champion}${x.role}`}
                className="flex min-w-0 flex-col rounded-lg bg-raised"
              >
                <PhotoTile
                  onPick={() => add(x.champion, x.role)}
                  art={<WideArt name={x.champion} />}
                  above={capitalise(
                    [
                      o.kind === 'ban' && x.role ? `wanted by their ${x.role}` : '',
                      x.in_pool_of ? `in ${x.in_pool_of}'s pool` : '',
                    ]
                      .filter(Boolean)
                      .join(', '),
                  )}
                  name={x.champion}
                  share={x.rate}
                  className="h-32"
                />
                <div className="grid gap-2 p-3 text-label text-muted-foreground">
                  <ul className="grid gap-1">
                    {x.why.map((w, i) => (
                      <li key={i}>
                        <WhyText w={w} teams={teams} />
                      </li>
                    ))}
                  </ul>
                  <RoleSplit x={x} />
                  {o.kind === 'pick' && <LaneLeaders champion={x.champion} role={x.role} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
