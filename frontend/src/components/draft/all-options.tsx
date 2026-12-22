import type { ActionIn, Board, Option, Role } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/share'
import { Holds } from '@/components/shared/holds'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Section } from '@/components/shared/section'
import { WhyText } from '@/components/shared/why-text'
import { RoleSplit } from './role-split'
import { ROLES } from '@/lib/draft/series'
import { cn } from '@/lib/utils'

export function AllOptions({
  b,
  us,
  onAdd,
}: {
  b: Board
  us: string
  onAdd: (a: ActionIn, role?: Role | null) => void
}) {
  const { next, next_team: team } = b.state
  if (!next || !team || !b.options) return null
  const o = b.options
  const ours = team === us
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
    <Section
      title={`All options for step ${next.step}`}
      aside={<Holds kind={o.kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />}
      sub={
        ours
          ? 'Our options, best first, with the games behind each.'
          : 'A forecast of what they will do, from their counted habits.'
      }
    >
      <div className={cn('grid gap-x-8', o.kind === 'pick' ? 'grid-cols-1' : 'grid-cols-1')}>
        {groups.map((g) => (
          <div key={g.title} className="mb-4">
            {o.kind === 'pick' && (
              <h3 className="mb-1 text-label text-muted-foreground">{g.title}</h3>
            )}
            <ul className="border-t border-border">
              {g.items.map((x) => (
                <li
                  key={`${x.champion}${x.role}`}
                  className="flex items-start gap-2 border-b border-border row-live"
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-start gap-3 py-2 text-left max-sm:flex-wrap"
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
                    <ul className="min-w-0 flex-1 text-label text-muted-foreground max-sm:basis-full">
                      {x.why.map((w, i) => (
                        <li key={i}>
                          <WhyText w={w} />
                        </li>
                      ))}
                    </ul>
                  </button>
                  {o.kind === 'pick' && (
                    <span className="py-2">
                      <LaneLeaders champion={x.champion} role={x.role} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
