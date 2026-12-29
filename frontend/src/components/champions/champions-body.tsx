import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Bento, Tile } from '@/components/shared/bento'
import { Tip } from '@/components/shared/hint'
import { PictureTile } from '@/components/shared/hero'
import { Block, SubHead } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useKept } from '@/hooks/use-kept'
import { useMedia } from '@/hooks/use-media'
import { useArrival } from '@/hooks/use-arrival'
import { usePick } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { FLEX_GAMES, flexPicks } from '@/lib/draft/flex'
import { rateText, xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { ChampionCard, ChampionHero, useBeside } from './champion-card'
import { LeaguePresence } from './league-presence'
import { PatchMoves } from './patch-moves'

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
    <section aria-label={role} className="grid gap-2 @md:grid-cols-[5rem_minmax(0,1fr)]">
      <div className="pt-2 capitalize">
        <SubHead>{role}</SubHead>
      </div>
      <ul
        className={cn(
          'grid gap-1.5',
          role === 'flex'
            ? 'grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]'
            : 'grid-cols-[repeat(auto-fill,minmax(4.1rem,1fr))]',
        )}
      >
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
                    'grid w-full press justify-items-center gap-1 rounded-md p-1.5 text-caption hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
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
            <Button
              variant="outline"
              size="touch"
              className="w-full px-1"
              aria-expanded={all}
              onClick={() => setAll(!all)}
            >
              {all ? 'Fewer' : `${list.length - shown} more`}
            </Button>
          </li>
        )}
      </ul>
    </section>
  )
}

type ChampionsBodyProps = { c: ChampionsOut; team: string }

export function ChampionsBody({ c, team }: ChampionsBodyProps) {
  const { pick, setPick } = usePick()
  const card = useArrival<HTMLDivElement>(pick, 'start')
  const { name } = useTeamList()
  const missing = !!pick && !c.champions.some((x) => x.champion === pick)
  const open = c.champions.find((x) => x.champion === pick) ?? c.champions[0]
  const others = c.champions.filter((x) => x.champion === open.champion && x !== open)
  const { tiles, mates } = useBeside(open, team)
  const flex = flexPicks(c.champions)
  const groups = [
    { role: 'flex', list: flex },
    ...[...ROLES, null].map((role) => ({
      role: role ?? 'Role unknown',
      list: c.champions.filter((x) => (x.role ?? null) === role).map((x) => [x]),
    })),
  ].filter((g) => g.list.length > 0)
  return (
    <Bento page="champions">
      <Tile id="answer" span={missing || !tiles.length ? 12 : 8} tall={!missing} narrow="row">
        <div ref={card} className="grid scroll-mt-36">
          {missing ? (
            <EmptyState
              what={`${name(team)} did not play ${pick}`}
              why={`Picked in ${xOfN({ count: 0, total: c.games })} with these filters.`}
            />
          ) : (
            <ChampionHero key={open.champion} c={open} />
          )}
        </div>
      </Tile>
      {(missing ? [] : tiles).map((tile, i) => (
        <Tile key={i} id={`beside-${i + 1}`} span={4} tall={tiles.length === 1}>
          {tile ? <PictureTile {...tile} /> : <Skeleton className="min-h-40" />}
        </Tile>
      ))}
      <Tile id="pool" span={12}>
        <Block
          mark="crown"
          title="What do they play?"
          lead="Pick a champion to see it above and below."
          sub={`Under each icon: how often they pick it.${flex.length > 0 ? ` Flex: two roles or more, at least ${FLEX_GAMES} games in each.` : ''}`}
          aside={<span className="xn">{unitCount(c.games)}</span>}
        >
          <div className="grid gap-4">
            {groups.map((g) => (
              <RolePool
                key={g.role}
                role={g.role}
                list={g.list}
                open={missing ? undefined : open.champion}
                onPick={setPick}
              />
            ))}
          </div>
        </Block>
      </Tile>
      {(missing ? [] : [open, ...others]).map((x) => (
        <Tile key={x.role} id={`card-${x.role}`} span={12}>
          <ChampionCard c={x} other={x !== open} shown={x === open ? mates : 0} />
        </Tile>
      ))}
      <Tile id="patch" span={6}>
        <PatchMoves team={team} />
      </Tile>
      <Tile id="league" span={6}>
        <LeaguePresence key={team} team={team} />
      </Tile>
    </Bento>
  )
}
