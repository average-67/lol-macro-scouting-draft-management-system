import type { ActionIn, Board, Option, Role } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/share'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { type Teams, WhyText } from '@/components/shared/why-text'
import { RoleSplit } from './role-split'
import { SubHead } from '@/components/shared/layout'
import { ROLES } from '@/lib/draft/series'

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
          <ul className="border-t border-border">
            {g.items.map((x) => (
              <li
                key={`${x.champion}${x.role}`}
                className="flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-border py-2"
              >
                <button
                  type="button"
                  className="press flex min-h-11 items-start gap-3 rounded-md p-2 text-left @max-md:flex-1"
                  onClick={() => add(x.champion, x.role)}
                >
                  <ChampionIcon name={x.champion} size={32} />
                  <span className="w-40 shrink-0">
                    <span className="block font-medium">{x.champion}</span>
                    <span className="block text-label text-faint">
                      {[
                        o.kind === 'ban' && x.role ? `Wanted by their ${x.role}` : '',
                        x.in_pool_of ? `In ${x.in_pool_of}'s pool` : '',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                    <Share share={x.rate} className="block text-label" unit="games" percent />
                    <RoleSplit x={x} />
                  </span>
                </button>
                <ul className="min-w-0 flex-1 text-label text-muted-foreground @max-md:order-last @max-md:basis-full">
                  {x.why.map((w, i) => (
                    <li key={i}>
                      <WhyText w={w} teams={teams} />
                    </li>
                  ))}
                </ul>
                {o.kind === 'pick' && <LaneLeaders champion={x.champion} role={x.role} />}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
