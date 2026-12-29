import { Link } from '@tanstack/react-router'
import {
  type FirstThing,
  type HabitsOut,
  type PlayersParams,
  useObjectives,
  usePlayers,
} from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { Block } from '@/components/shared/layout'
import { GapList } from '@/components/shared/gap-list'
import { GoLink } from '@/components/shared/go'
import { Plot } from '@/components/shared/plots'
import { Stat, Stats } from '@/components/shared/stat'
import { useLinks } from '@/hooks/use-links'
import type { GlyphName } from '@/lib/game/glyphs'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { fraction, isSmall, live, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, sampleText } from '@/lib/text/format'
import { signedText } from '@/lib/text/units'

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
      <Stats label="First objectives">
        {tiles
          .filter(({ take }) => live(take.took))
          .map(({ take, mark, label }) => (
            <Stat
              key={label}
              label={
                <GoLink go={teamTarget(team, 'objectives', { side })} whole>
                  {label}
                </GoLink>
              }
              title={label}
              share={take.took}
              league={take.league ? 100 * take.league.share : undefined}
              mark={mark}
            />
          ))}
      </Stats>
    </Block>
  )
}

const FIRST_TILES: Partial<Record<FirstThing, { mark: GlyphName; label: string }>> = {
  dragon: { mark: 'dragon', label: 'First dragon' },
  herald: { mark: 'herald', label: 'First herald' },
  grubs: { mark: 'grubs', label: 'First grubs' },
}

const COUNTS = [
  { name: 'Picked', look: 'bg-side-1' },
  { name: 'Won', look: 'bg-positive' },
  { name: 'Banned by others', look: 'bg-negative' },
]
const CHAMPIONS = 8

/** The champions they pick most, in games: picked, won, and banned against them. */
export function Champions({ h, team }: OverviewProps) {
  const links = useLinks(team)
  const top = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
    .slice(0, CHAMPIONS)
  if (top.length === 0) return null
  return (
    <Block
      mark="crown"
      title="Which champions do they pick most?"
      lead="Pick one to see how they play it."
    >
      <Plot
        label="Champions they pick most"
        bars={COUNTS}
        note="Number of games"
        items={top.map((c) => ({
          key: c.champion,
          values: [c.picked, c.won, c.banned_against].map((s) => s.count),
          go: links.champion(c.champion),
          tip: tip(
            c.champion,
            `Picked: ${gamesLine(c.picked)}`,
            againstLine(c.picked, c.league),
            `Won: ${gamesLine(c.won)}`,
            `Banned against them: ${gamesLine(c.banned_against)}`,
          ),
          under: (
            <>
              <ChampionIcon name={c.champion} size={40} className="rounded-full" />
              <span className="max-w-full truncate text-label font-semibold">{c.champion}</span>
              <span className="xn">{fraction(c.picked)}</span>
            </>
          ),
        }))}
      />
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

/** Gold against the lane opponent at 15 minutes: to the right is ahead. */
export function GoldAt15({ team, cut }: TeamProps) {
  const links = useLinks(team)
  const players = ok(usePlayers(team, cut).data)?.players ?? []
  const items = players.flatMap((p) => {
    const t = p.traits?.find((x) => x.trait === 'gold_diff_15')
    if (!t) return []
    const text = signedText(t.value)
    return [
      {
        key: p.name,
        label: p.name,
        value: t.value,
        league: 0,
        text,
        games: `${sampleText(t.played)}, rank ${t.rank}/${t.ranked}`,
        small: isSmall(t.played),
        link: links.player(p.name),
        tip: tip(
          `${p.name}, gold against their lane at 15:00`,
          `${text} on average, ${sampleText(t.played)}`,
          `Rank ${t.rank} of ${t.ranked} in the role`,
        ),
      },
    ]
  })
  if (items.length === 0) return null
  return (
    <Block mark="gold" title="Gold lead at 15:00" lead="Right of the line: ahead of their lane.">
      <GapList name="even" least={200} items={items} />
    </Block>
  )
}
