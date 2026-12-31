import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { PictureTile } from '@/components/shared/cards/hero'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { Block, SubHead } from '@/components/shared/layout/block'
import { EmptyState } from '@/components/shared/layout/section'
import { useTop } from '@/components/shared/layout/use-top'
import { Skeleton } from '@/components/ui/skeleton'
import { useArrival } from '@/hooks/screen/use-arrival'
import { usePick } from '@/hooks/address/use-pick'
import { tipOn } from '@/lib/app/tips/tips'
import { useTeamList } from '@/hooks/data/use-teams'
import { FLEX_GAMES, flexPicks } from '@/lib/draft/flex'
import { countText, isRare, RARE_UNDER, type Share, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { partsCard, shareCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { ChampionCard, ChampionHero, useBeside } from './champion-card'
import { LeaguePresence } from './league-presence'
import { PatchMoves } from './patch-moves'

const ROLES = ['top', 'jungle', 'mid', 'bot', 'support'] as const

type RolePoolProps = {
  role: string
  list: TeamChampion[]
  flex: Map<string, TeamChampion[]>
  open?: string
  onPick: (champion: string) => void
}

const SHOWN = 6

const ROLE_LOOKS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-5']

function pickTip(champion: string, picked: Share, roles?: TeamChampion[]): TipCard {
  if (!roles) return shareCard(champion, picked)
  const parts = roles.map((x, i) => ({
    name: capitalise(x.role ?? ''),
    value: countText(x.picked.count),
    size: x.picked.count,
    look: ROLE_LOOKS[i],
  }))
  const all = parts.reduce((sum, p) => sum + p.size, 0)
  return partsCard(champion, parts, { value: unitCount(all) })
}

function RolePool({ role, list, flex, open, onPick }: RolePoolProps) {
  const usual = list.filter((x) => !isRare(x.picked))
  const top = useTop(role, usual.length ? usual : list, SHOWN)
  const chosen = list.find((x) => x.champion === open)
  const rare = usual.length ? list.filter((x) => isRare(x.picked) && x !== chosen) : []
  const rows = chosen && !top.rows.includes(chosen) ? [...top.rows, chosen] : top.rows
  return (
    <section
      aria-label={role}
      className="grid min-w-0 content-start gap-2 @4xl:grid-cols-[6.5rem_minmax(0,1fr)] @4xl:gap-4"
    >
      <div className="flex min-h-7 items-center justify-between gap-2 @4xl:flex-col @4xl:items-start @4xl:justify-center @4xl:gap-0.5 [&>h3]:mb-0 [&>h3]:capitalize">
        <SubHead>{role}</SubHead>
        {rare.length > 0 && (
          <p
            {...tipOn(rare.map((x) => x.champion).join(', '))}
            tabIndex={0}
            className="w-fit rounded-sm text-label text-faint focus-visible:outline-2 focus-visible:outline-ring"
          >
            {rare.length} under {RARE_UNDER}%
          </p>
        )}
        <span className="pointer-fine:[&>button]:min-h-6 pointer-fine:[&>button]:px-2 pointer-fine:[&>button]:py-0 [&>button]:text-caption">
          {top.button}
        </span>
      </div>
      <PickTiles
        label={role}
        value={open}
        onPick={onPick}
        beside="tight"
        tiles={rows.map(({ champion, picked }) => {
          const roles = flex.get(champion)
          return {
            key: champion,
            name: champion,
            image: <ChampionIcon name={champion} size={64} />,
            mark: roles && (
              <span className="whitespace-nowrap text-foreground">
                also{' '}
                {roles
                  .filter((x) => x.role !== role)
                  .map((x) => x.role)
                  .join(', ')}
              </span>
            ),
            share: picked,
            tip: pickTip(champion, picked, roles),
          }
        })}
      />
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
  const { tiles, mates } = useBeside(open)
  const flex = new Map(flexPicks(c.champions).map((roles) => [roles[0].champion, roles]))
  const groups = [...ROLES, null]
    .map((role) => ({
      role: role ?? 'Role unknown',
      list: c.champions.filter((x) => (x.role ?? null) === role),
    }))
    .filter((g) => g.list.length > 0)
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
          lead="Press a champion to see it above and below."
          sub={`${unitCount(c.games)}. Under each name: how often they pick it.${flex.size > 0 ? ` Also: another role with at least ${FLEX_GAMES} games.` : ''}`}
        >
          <div className="grid gap-4 @4xl:gap-3">
            {groups.map((g) => (
              <RolePool
                key={g.role}
                role={g.role}
                list={g.list}
                flex={flex}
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
