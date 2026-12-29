import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Tip } from '@/components/shared/hint'
import { Block, SubHead } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { Button } from '@/components/ui/button'
import { useKept } from '@/hooks/use-kept'
import { useMedia } from '@/hooks/use-media'
import { useArrival } from '@/hooks/use-arrival'
import { usePick } from '@/hooks/use-pick'
import { useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { FLEX_GAMES, flexPicks } from '@/lib/draft/flex'
import { rateText, xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { ChampionCard } from './champion-card'

const ROLES = ['top', 'jungle', 'mid', 'bot', 'support'] as const

type RolePoolProps = {
  role: string
  list: TeamChampion[][]
  open?: string
  onPick: (champion: string) => void
}

function RolePool({ role, list, open, onPick }: RolePoolProps) {
  const [all, setAll] = useKept(`all ${role}`, false)
  const shown = useMedia('(min-width: 1024px)') ? 12 : 8
  return (
    <section aria-label={role} className="grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)]">
      <div className="pt-2 capitalize">
        <SubHead>{role}</SubHead>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {(all ? list : list.slice(0, shown)).map((roles) => {
          const { champion, picked } = roles[0]
          const flex = roles.length > 1
          const games = flex
            ? `${roles.map((x) => `${x.role} ${x.picked.count}`).join(', ')} of ${unitCount(picked.total)}`
            : xOfN(picked)
          const often = roles.map((x) => (flex ? `${x.role} ` : '') + rateText(x.picked))
          return (
            <li key={champion}>
              <Tip
                tip={tip(
                  champion,
                  ...roles.map(
                    (x) =>
                      `${flex && x.role ? capitalise(x.role) : 'Picked'}: ${gamesLine(x.picked)}`,
                  ),
                )}
              >
                <button
                  type="button"
                  aria-pressed={open === champion}
                  aria-label={`${champion}, ${often.join(' ')}, ${role}, ${games}`}
                  onClick={() => onPick(champion)}
                  className={cn(
                    'grid press justify-items-center gap-1 rounded-md p-1.5 text-caption hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                    greyClass(picked),
                  )}
                >
                  <ChampionIcon name={champion} size={44} />
                  {often.map((line) => (
                    <span key={line} className="capitalize">
                      {line}
                    </span>
                  ))}
                </button>
              </Tip>
            </li>
          )
        })}
        {list.length > shown && (
          <li className="self-center">
            <Button variant="outline" size="touch" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? 'Fewer' : `${list.length - shown} more`}
            </Button>
          </li>
        )}
      </ul>
    </section>
  )
}

export function ChampionsBody({ c }: { c: ChampionsOut }) {
  const { pick, setPick } = usePick()
  const card = useArrival<HTMLDivElement>(pick, 'start')
  const name = useTeamList().name(useRouteTeam() ?? '')
  const open = pick ?? c.champions[0].champion
  const missing = !c.champions.some((x) => x.champion === open)
  const flex = flexPicks(c.champions)
  const groups = [
    { role: 'flex', list: flex },
    ...[...ROLES, null].map((role) => ({
      role: role ?? 'Role unknown',
      list: c.champions.filter((x) => (x.role ?? null) === role).map((x) => [x]),
    })),
  ].filter((g) => g.list.length > 0)
  return (
    <>
      <Block className="mt-(--g)" mark="crown" title="Which champion?" lead="" sub="">
        <div className="grid gap-4">
          <p className="text-label text-faint">
            Under each icon: how often they pick it, {unitCount(c.games)}
            {flex.length > 0 && `. Flex: two roles or more, at least ${FLEX_GAMES} games in each.`}
          </p>
          {groups.map((g) => (
            <RolePool key={g.role} role={g.role} list={g.list} open={open} onPick={setPick} />
          ))}
        </div>
      </Block>
      <div ref={card} className="scroll-mt-36">
        {missing && (
          <EmptyState
            what={`${name} did not play ${open}`}
            why={`Picked in ${xOfN({ count: 0, total: c.games })} with these filters.`}
          />
        )}
        {c.champions
          .filter((x) => x.champion === open)
          .map((x) => (
            <ChampionCard key={`${x.champion}-${x.role}`} c={x} />
          ))}
      </div>
    </>
  )
}
