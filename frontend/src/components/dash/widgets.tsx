import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  type ChampionStat,
  type FirstThing,
  type HabitsOut,
  type PlayersParams,
  useObjectives,
  usePlayers,
} from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { Block } from '@/components/shared/layout'
import { type Bar, Bars, COLUMN, Legend, StatTile, UNDER } from '@/components/shared/plots'
import type { GlyphName } from '@/lib/game/glyphs'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { live, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const Aside = ({ children }: { children: ReactNode }) => (
  <span className="ml-auto text-label text-muted-foreground">{children}</span>
)

/** The filters of the page, as the endpoints take them. */
type Cut = PlayersParams
type OverviewProps = { h: HabitsOut; team: string }

/** The first objectives of the game, each a way into Objectives; how often they win stands in the page head. */
export function Firsts({ h, team, side }: OverviewProps & Pick<Cut, 'side'>) {
  const o = ok(useObjectives(team, { window: h.window.key, side }).data)
  if (!o) return null
  const tiles = [
    { mark: 'turret' as const, label: 'First tower', take: o.first_turret },
    ...o.first_takes.flatMap((take) =>
      take.first in FIRST_TILES ? [{ ...FIRST_TILES[take.first]!, take }] : [],
    ),
  ]
  return (
    <Block
      mark="dragon"
      title="What do they take first?"
      lead="Bar past the line: more often than the league. Pick one to open Objectives."
      sub="Games they took it first, out of the games where one fell."
    >
      <ul className="grid h-full auto-rows-fr grid-cols-2 gap-2">
        {tiles
          .filter(({ take }) => live(take.took))
          .map(({ take, ...t }) => (
            <StatTile
              key={t.label}
              {...t}
              share={take.took}
              league={take.league ? 100 * take.league.share : undefined}
              unit="games"
              to={teamTarget(team, 'objectives', { side })}
            />
          ))}
      </ul>
    </Block>
  )
}

const FIRST_TILES: Partial<Record<FirstThing, { mark: GlyphName; label: string }>> = {
  dragon: { mark: 'dragon', label: 'First dragon' },
  herald: { mark: 'herald', label: 'First herald' },
  grubs: { mark: 'grubs', label: 'First grubs' },
}

const BARS: Bar[] = [
  ['Picked', 'bg-side-1'],
  ['Won', 'bg-positive'],
  ['Banned by others', 'bg-negative'],
]
const CHAMPIONS = 8

/** The champions they pick most, in games: picked, won, and banned against them. */
export function Champions({ h, team }: OverviewProps) {
  const top = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
    .slice(0, CHAMPIONS)
  if (top.length === 0) return null
  const counts = (c: ChampionStat) => [c.picked, c.won, c.banned_against].map((s) => s.count)
  const most = Math.max(...top.flatMap(counts))
  return (
    <Block
      mark="crown"
      title="Champions they pick most"
      lead="In games. Pick one to see how they play it."
      aside={
        <Aside>
          <Legend bars={BARS} />
        </Aside>
      }
    >
      <ul className="grid h-full auto-cols-fr grid-flow-col gap-1 @md:gap-2">
        {top.map((c, i) => (
          <li key={c.champion} className={cn('min-w-0', i > 4 && '@max-md:hidden')}>
            <Link
              {...teamTarget(team, 'champions', { champion: c.champion })}
              data-tip={tip(
                c.champion,
                `Picked: ${gamesLine(c.picked, 'games')}`,
                againstLine(c.picked, c.league),
                `Won: ${gamesLine(c.won, 'games')}`,
                `Banned against them: ${gamesLine(c.banned_against, 'games')}`,
              )}
              className={COLUMN}
            >
              <Bars bars={BARS} values={counts(c)} most={most} />
              <span className={UNDER}>
                <ChampionIcon name={c.champion} size={40} className="rounded-full" />
                <span className="max-w-full truncate text-label font-semibold">{c.champion}</span>
                <span className="xn">
                  {c.picked.count}/{c.picked.total}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Block>
  )
}

type TeamProps = { team: string; cut: Cut }

/** The five as pictures: each on the champion they play most. */
export function Five({ team, cut }: TeamProps) {
  const players = ok(usePlayers(team, cut).data)?.players ?? []
  const each = players.flatMap((p) => p.champions.slice(0, 1).map((top) => ({ p, top })))
  if (each.length === 0) return null
  return (
    <Block mark="crown" title="Who plays what most" lead="Pick a player to see how they play.">
      <ul className="grid h-full grid-cols-2 gap-2 @md:grid-cols-5">
        {each.map(({ p, top: { champion, games, won } }) => {
          const role = p.role ? capitalise(p.role) : 'Player'
          return (
            <li key={p.name} className="@max-md:first:col-span-2">
              <Link
                {...teamTarget(team, 'players', { player: p.name })}
                data-tip={tip(
                  `${p.name}, ${role}`,
                  `${champion}: ${gamesLine(games, 'games')}`,
                  `Won: ${gamesLine(won, 'games')}`,
                )}
                className="press relative isolate grid h-full min-h-61 content-end overflow-hidden rounded-lg p-3 text-white no-underline! focus-visible:outline-2 focus-visible:outline-ring"
              >
                <LoadingArt
                  name={champion}
                  className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%]"
                />
                <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/20 to-transparent" />
                <span className="text-caption text-white/80">{role}</span>
                <span className="truncate font-semibold">{p.name}</span>
                <span className="mt-1 truncate text-label">{champion}</span>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-label text-xl leading-6 font-bold">
                    {percentText(games)}
                  </span>
                  <span className="text-caption text-white/80">
                    {games.count}/{games.total}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

const FULL = 12 // px kept free at the end of a bar

/** Gold against the lane opponent at 15 minutes: to the right is ahead. */
export function GoldAt15({ team, cut }: TeamProps) {
  const players = ok(usePlayers(team, cut).data)?.players ?? []
  const rows = players.flatMap((p) => {
    const t = p.traits?.find((x) => x.trait === 'gold_diff_15')
    return t ? [{ p, t }] : []
  })
  if (rows.length === 0) return null
  const most = Math.max(...rows.map(({ t }) => Math.abs(t.value)))
  return (
    <Block mark="gold" title="Gold lead at 15:00" lead="Right of the middle: ahead of their lane.">
      <ul className="grid h-full content-between gap-3">
        {rows.map(({ p, t }) => {
          const ahead = t.value >= 0
          return (
            <li
              key={p.name}
              data-tip={tip(
                `${p.name}, gold against their lane at 15:00`,
                `${ahead ? '+' : '−'}${Math.abs(Math.round(t.value))} on average, ${t.played.count} games`,
                t.rank != null && `${t.rank} of ${t.ranked} in this role`,
              )}
              className="grid gap-1"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate font-semibold">{p.name}</span>
                <span className="font-label font-bold tabular-nums">
                  {ahead ? '+' : '−'}
                  {Math.abs(Math.round(t.value))}
                </span>
              </span>
              <span aria-hidden className="relative h-1.5 bg-foreground/8">
                <span className="absolute inset-y-[-3px] left-1/2 w-px bg-foreground/40" />
                <span
                  className={cn(
                    'absolute inset-y-0',
                    ahead ? 'left-1/2 bg-positive' : 'right-1/2 bg-negative',
                  )}
                  style={{ width: `calc(${(50 * Math.abs(t.value)) / most}% - ${FULL}px)` }}
                />
              </span>
              <span className="xn">
                {t.played.count} games, rank {t.rank}/{t.ranked}
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
