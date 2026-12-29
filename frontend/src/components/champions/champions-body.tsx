import { useRef, useState } from 'react'
import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Bento, Tile } from '@/components/shared/bento'
import { Tip } from '@/components/shared/hint'
import { PictureTile } from '@/components/shared/hero'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useMedia } from '@/hooks/use-media'
import { usePick } from '@/hooks/use-pick'
import { FLEX_GAMES, flexPicks } from '@/lib/draft/flex'
import { percentText, xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { ChampionCard, ChampionHero, useBeside } from './champion-card'
import { LeaguePresence } from './league-presence'
import { PatchMoves } from './patch-moves'

const ROLES = ['top', 'jungle', 'mid', 'bot', 'support'] as const

type RolePoolProps = {
  role: string
  list: TeamChampion[][]
  open: string
  onPick: (champion: string) => void
}

function RolePool({ role, list, open, onPick }: RolePoolProps) {
  const [all, setAll] = useState(false)
  const shown = useMedia('(min-width: 1024px)') ? 12 : 8
  return (
    <section aria-label={role} className="grid gap-2 @md:grid-cols-[5rem_minmax(0,1fr)]">
      <h3 className="pt-2 text-label font-medium text-muted-foreground capitalize">{role}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {(all ? list : list.slice(0, shown)).map((roles) => {
          const { champion, picked } = roles[0]
          const flex = roles.length > 1
          const games = flex
            ? `${roles.map((x) => `${x.role} ${x.picked.count}`).join(', ')} of ${unitCount(picked.total)}`
            : xOfN(picked)
          const often = roles.map((x) => (flex ? `${x.role} ` : '') + percentText(x.picked))
          return (
            <li key={champion}>
              <Tip tip={`${champion}: ${flex ? games : `picked in ${games}`}`}>
                <button
                  type="button"
                  aria-pressed={open === champion}
                  aria-label={`${champion}, ${often.join(' ')}, ${role}, ${games}`}
                  onClick={() => onPick(champion)}
                  className={cn(
                    'grid press justify-items-center gap-1 rounded-md p-1.5 text-caption hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                    open === champion && 'bg-accent-tint',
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
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="px-2 py-1.5 pointer-coarse:min-h-10 text-label text-brand-2 underline-offset-2 hover:underline"
            >
              {all ? 'Fewer' : `${list.length - shown} more`}
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}

type ChampionsBodyProps = { c: ChampionsOut; team: string }

export function ChampionsBody({ c, team }: ChampionsBodyProps) {
  const { pick, setPick } = usePick()
  const card = useRef<HTMLDivElement>(null)
  const show = (champion: string) => {
    setPick(champion)
    requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'nearest' }))
  }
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
      <Tile id="answer" span={tiles.length ? 8 : 12} tall narrow="row">
        <div ref={card} className="grid scroll-mt-4 scroll-mb-4">
          <ChampionHero key={open.champion} c={open} />
        </div>
      </Tile>
      {tiles.map((tile, i) => (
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
                open={open.champion}
                onPick={show}
              />
            ))}
          </div>
        </Block>
      </Tile>
      {[open, ...others].map((x) => (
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
