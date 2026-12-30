import {
  type FirstThing,
  type HabitsOut,
  type PlayersParams,
  useObjectives,
  usePlayers,
} from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { Block, Note } from '@/components/shared/layout'
import { WonRate } from '@/components/shared/won-rate'
import { GapList } from '@/components/shared/gap-list'
import { GoLink } from '@/components/shared/go'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Plot } from '@/components/shared/plots'
import { Stat, Stats } from '@/components/shared/stat'
import { useLinks } from '@/hooks/use-links'
import type { GlyphName } from '@/lib/game/glyphs'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { isSmall, live } from '@/lib/stats/shapes'
import { sampleLine } from '@/lib/stats/count'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, sampleText } from '@/lib/text/format'
import { signedText } from '@/lib/text/units'

/** The filters of the page, as the endpoints take them. */
type Cut = PlayersParams
type OverviewProps = { h: HabitsOut; team: string }
type FirstsProps = OverviewProps & Pick<Cut, 'side'> & { everyGame?: boolean }

/** The first objectives of the game, each a way into Objectives; how often they win stands in the page head. */
export function Firsts({ h, team, side, everyGame }: FirstsProps) {
  const window = h.window.key
  const o = ok(useObjectives(team, { window, side }).data)
  if (!o) return null
  const tiles = [
    { mark: 'turret' as const, label: 'First turret', take: o.first_turret },
    ...o.first_takes.flatMap((take) =>
      take.first in FIRST_TILES ? [{ ...FIRST_TILES[take.first]!, take }] : [],
    ),
  ]
  return (
    <Block
      mark="dragon"
      title="What do they take first?"
      lead="Bar past the line: more often than the league. Press one to open Objectives."
      sub="Games they took it first, out of the games where one fell."
      aside={everyGame && 'Every game of a series'}
    >
      {tiles.every(({ take }) => !live(take.took)) && (
        <Note>No first objective fell in these games.</Note>
      )}
      <Stats label="First objectives">
        {tiles
          .filter(({ take }) => live(take.took))
          .map(({ take, mark, label }) => (
            <Stat
              key={label}
              label={
                <GoLink go={teamTarget(team, 'objectives', { window, side })} whole>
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
  { name: 'Picked', look: 'bg-chart-1' },
  { name: 'Banned', look: 'bg-chart-2' },
]
const CHAMPIONS = 8

/** The champions they pick most, in games: picked, won, and banned against them. */
export function Champions({ h, team }: OverviewProps) {
  const links = useLinks(team)
  const top = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
    .slice(0, CHAMPIONS)
  return (
    <Block
      mark="crown"
      title="Which champions do they pick most?"
      lead="Press one to see how they play it."
      sub="The dark part of a bar: games they lost. The green percent: games they won. Banned: by the other team."
    >
      {top.length === 0 && <Note>No champion picked in these games.</Note>}
      <Plot
        label="Champions they pick most"
        bars={COUNTS}
        note="Number of games"
        items={top.map((c) => ({
          key: c.champion,
          values: [c.picked, c.banned_against].map((s) => s.count),
          onTop: [c.picked.count - c.won.count],
          go: links.champion(c.champion),
          tip: tip(
            c.champion,
            `Picked: ${gamesLine(c.picked)}`,
            againstLine(c.picked, c.league),
            `Won: ${gamesLine(c.won)}`,
            `Banned against them: ${gamesLine(c.banned_against)}`,
          ),
          picture: <ChampionIcon name={c.champion} size={40} className="rounded-full" />,
          name: c.champion,
          note: <WonRate won={c.won} />,
        }))}
      />
    </Block>
  )
}

type TeamProps = { team: string; cut: Cut }

/** The five as pictures: each on the champion they play most. */
export function Five({ team, cut }: TeamProps) {
  const links = useLinks(team)
  const data = ok(usePlayers(team, cut).data)
  if (!data) return null
  const each = data.players.flatMap((p) => p.champions.slice(0, 1).map((top) => ({ p, top })))
  return (
    <Block mark="crown" title="Who plays what most" lead="Press a player to see how they play.">
      {each.length === 0 && <Note>No champion of a player in these games.</Note>}
      <ul className="grid h-full grid-cols-2 gap-2 @md:grid-cols-5">
        {each.map(({ p, top: { champion, games, won } }) => {
          const role = p.role ? capitalise(p.role) : 'Player'
          return (
            <li key={p.name} className="@max-md:first:col-span-2">
              <PhotoTile
                go={links.player(p.name)}
                tip={tip(
                  `${p.name}, ${role}`,
                  `Picked ${champion}: ${gamesLine(games, 'games')}`,
                  `Won: ${gamesLine(won, 'games')}`,
                )}
                art={
                  <LoadingArt
                    name={champion}
                    className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%]"
                  />
                }
                above={role}
                name={p.name}
                note={champion}
                share={games}
                className="min-h-61"
              />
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
  const data = ok(usePlayers(team, cut).data)
  if (!data) return null
  const items = data.players.flatMap((p) => {
    const t = p.traits?.find((x) => x.trait === 'gold_diff_15')
    if (!t) return []
    const text = signedText(t.value)
    return [
      {
        key: p.name,
        label: p.name,
        icon: p.champions[0] && (
          <ChampionIcon name={p.champions[0].champion} size={40} className="rounded-full" />
        ),
        value: t.value,
        league: 0,
        text,
        games: sampleText(t.played),
        small: isSmall(t.played),
        link: links.player(p.name),
        tip: tip(p.name, `Gold lead at 15:00: ${text}`, `Mean of ${sampleLine(t.played)}`),
      },
    ]
  })
  return (
    <Block mark="gold" title="Gold lead at 15:00" lead="Right of the line: ahead of their lane.">
      {items.length === 0 ? (
        <Note>No game with a gold lead at 15:00.</Note>
      ) : (
        <GapList least={200} items={items} />
      )}
    </Block>
  )
}
