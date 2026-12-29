import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Bento, Tile } from '@/components/shared/bento'
import { PictureTile } from '@/components/shared/hero'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Block, SubHead } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { useTop } from '@/components/shared/use-top'
import { Skeleton } from '@/components/ui/skeleton'
import { useMedia } from '@/hooks/use-media'
import { useArrival } from '@/hooks/use-arrival'
import { usePick } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { FLEX_GAMES, flexPicks } from '@/lib/draft/flex'
import { fraction, isSmall, percentText, xOfN } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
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

const SHOWN = 6
const STRETCHED = 4

function RolePool({ role, list, open, onPick }: RolePoolProps) {
  const top = useTop(role, list, SHOWN)
  const wide = useMedia('(min-width: 1024px)')
  const chosen = list.find((roles) => roles[0].champion === open)
  const rows = chosen && !top.rows.includes(chosen) ? [...top.rows, chosen] : top.rows
  return (
    <section aria-label={role} className="min-w-0">
      <div className="capitalize">
        <SubHead>{role}</SubHead>
      </div>
      <PickTiles
        label={role}
        value={open}
        onPick={onPick}
        beside={wide && list.length <= STRETCHED}
        tiles={rows.map((roles) => {
          const { champion, picked } = roles[0]
          const flex = roles.length > 1
          return {
            key: champion,
            name: champion,
            image: <ChampionIcon name={champion} size={36} />,
            share: flex ? undefined : picked,
            note: flex
              ? roles.map((x) => (
                  <span key={x.role} className="flex flex-wrap justify-between gap-x-2">
                    <span className="capitalize">
                      {x.role}
                      {!isSmall(x.picked) && ` ${percentText(x.picked)}`}
                    </span>
                    <span>{fraction(x.picked)}</span>
                  </span>
                ))
              : undefined,
            tip: tip(
              champion,
              ...roles.map(
                (x) => `${flex && x.role ? capitalise(x.role) : 'Picked'}: ${gamesLine(x.picked)}`,
              ),
            ),
          }
        })}
      />
      {top.toggle}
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
          lead="Press a champion to see it above and below."
          sub={`Under each name: how often they pick it.${flex.length > 0 ? ` Flex: two roles or more, at least ${FLEX_GAMES} games in each.` : ''}`}
          aside={unitCount(c.games)}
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
