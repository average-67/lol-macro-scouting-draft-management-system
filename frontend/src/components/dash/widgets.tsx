import { Link } from '@tanstack/react-router'
import {
  type ChampionStat,
  type FirstThing,
  type HabitsOut,
  type PlayersParams,
  useObjectives,
  usePlayers,
} from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { live, percentText, type Share } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BAD, type Bar, Bars, COLUMN, GOOD, Legend, Panel, Ring, StatTile, UNDER } from './panel'

const lost = (s: Share): Share => ({ count: s.total - s.count, total: s.total })

/** The filters of the page, as the endpoints take them. */
type Cut = PlayersParams
type OverviewProps = { h: HabitsOut; team: string; className?: string }

/** How often they win: games in the ring, sides and first objectives in the tiles. */
export function Overview({ h, team, side, className }: OverviewProps & Pick<Cut, 'side'>) {
  const o = ok(useObjectives(team, { window: h.window.key, side }).data)
  const first = (kind: FirstThing) => o?.first_takes.find((t) => t.first === kind)?.took
  const { games, blue, red } = h.record
  const tiles = [
    ['First tower', o?.first_turret?.took, 'games'],
    ['First grubs', first('grubs'), 'games'],
    ['First herald', first('herald'), 'games'],
    ['First dragon', first('dragon'), 'games'],
    ['First inhibitor', o?.first_inhibitor?.took, 'games'],
    ['Dragons taken', o?.dragon_share.dragons, 'dragons'],
    ['Epic by 9:00', o?.first_epic_by_9.took, 'games'],
    ['Mid tower', o?.turrets.find((t) => t.turret === 'mid1')?.took, 'games'],
  ] as const
  return (
    <Panel title="How often they win" aside={`${games.total} games`} className={className}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 max-sm:justify-center">
        <Ring share={games} label="Games won" unit="games" />
        <dl className="grid min-w-0 flex-1 basis-60 grid-cols-2 gap-2">
          <StatTile label="Won" share={games} unit="games" tone={GOOD} />
          <StatTile label="Lost" share={lost(games)} unit="games" tone={BAD} />
          {live(blue) && (
            <StatTile
              label="Won on blue"
              share={blue}
              league={h.record.league_blue}
              unit="games"
              tone="border-rift-blue from-rift-blue/20"
            />
          )}
          {live(red) && (
            <StatTile
              label="Won on red"
              share={red}
              unit="games"
              tone="border-rift-red from-rift-red/20"
            />
          )}
        </dl>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(
          ([label, share, unit]) =>
            share &&
            live(share) && <StatTile key={label} label={label} share={share} unit={unit} />,
        )}
      </dl>
    </Panel>
  )
}

const BARS: Bar[] = [
  ['Picked', 'bg-side-1'],
  ['Won', 'bg-positive'],
  ['Banned by others', 'bg-negative'],
]
const CHAMPIONS = 6

/** The champions they pick most, in games: picked, won, and banned against them. */
export function Champions({ h, team, className }: OverviewProps) {
  const top = h.champions
    .filter((c) => c.picked.count > 0)
    .toSorted((a, b) => b.picked.count - a.picked.count)
    .slice(0, CHAMPIONS)
  if (top.length === 0) return null
  const counts = (c: ChampionStat) => [c.picked, c.won, c.banned_against].map((s) => s.count)
  const most = Math.max(...top.flatMap(counts))
  return (
    <Panel title="Champions they pick most" className={className} aside={<Legend bars={BARS} />}>
      <ul className="grid auto-cols-fr grid-flow-col gap-1 sm:gap-2">
        {top.map((c, i) => (
          <li key={c.champion} className={cn('min-w-0', i > 4 && 'max-sm:hidden')}>
            <Link
              {...teamTarget(team, 'champions', { champion: c.champion })}
              data-tip={tip(
                c.champion,
                `Picked: ${gamesLine(c.picked, 'games')}`,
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
    </Panel>
  )
}

type TeamProps = { team: string; cut: Cut; className?: string }

/** The five as pictures: each on the champion they play most. */
export function Five({ team, cut, className }: TeamProps) {
  const players = ok(usePlayers(team, cut).data)?.players ?? []
  const each = players.flatMap((p) => p.champions.slice(0, 1).map((top) => ({ p, top })))
  if (each.length === 0) return null
  return (
    <Panel title="Who plays what most" className={className}>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {each.map(({ p, top: { champion, games, won } }) => {
          const role = p.role ? capitalise(p.role) : 'Player'
          return (
            <li key={p.name} className="max-sm:first:col-span-2">
              <Link
                {...teamTarget(team, 'players', { player: p.name })}
                data-tip={tip(
                  `${p.name}, ${role}`,
                  `${champion}: ${gamesLine(games, 'games')}`,
                  `Won: ${gamesLine(won, 'games')}`,
                )}
                className="press relative isolate grid h-[244px] content-end overflow-hidden rounded-lg p-3 text-white no-underline! focus-visible:outline-2 focus-visible:outline-ring"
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
    </Panel>
  )
}

const FULL = 12 // px kept free at the end of a bar

/** Gold against the lane opponent at 15 minutes: to the right is ahead. */
export function GoldAt15({ team, cut, className }: TeamProps) {
  const players = ok(usePlayers(team, cut).data)?.players ?? []
  const rows = players.flatMap((p) => {
    const t = p.traits?.find((x) => x.trait === 'gold_diff_15')
    return t ? [{ p, t }] : []
  })
  if (rows.length === 0) return null
  const most = Math.max(...rows.map(({ t }) => Math.abs(t.value)))
  return (
    <Panel title="Gold lead at 15:00" className={className}>
      <ul className="grid h-[calc(100%-36px)] content-between gap-3">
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
    </Panel>
  )
}
