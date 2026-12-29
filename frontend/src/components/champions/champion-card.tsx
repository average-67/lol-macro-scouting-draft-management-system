import type { ComponentProps } from 'react'
import { type TeamChampion, useLaneCounters } from '@/api/generated'
import { ChampionIcon, Spells, TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, type PictureTile } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { ItemRow } from '@/components/shared/item-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block, Part } from '@/components/shared/layout'
import { StatTile } from '@/components/shared/plots'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share, ShareStack } from '@/components/shared/share'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { numberOf, pct, xOfN } from '@/lib/stats/shapes'
import { usePageSearch } from '@/hooks/use-teams'
import { greyClass } from '@/lib/stats/count'
import { shareTip, tip } from '@/lib/stats/tip'
import { capitalise, clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

function SeriesBars({ games }: { games: TeamChampion['by_game_number'] }) {
  return (
    <ol className="flex max-w-sm gap-3">
      {games.map((g, i) => (
        <li
          key={i}
          data-tip={shareTip(`Game ${i + 1} of a series`, g)}
          className={cn(
            'row-live grid flex-1 gap-1 rounded-sm text-center text-caption',
            greyClass(g),
          )}
        >
          <span className="flex h-16 items-end rounded-sm bg-track">
            <span className="w-full rounded-sm bg-bar" style={{ height: `${pct(g)}%` }} />
          </span>
          <span>Game {i + 1}</span>
          <Share share={g} unit="games" compact />
        </li>
      ))}
    </ol>
  )
}

const laneOf = (c: TeamChampion) => (c.role ? capitalise(c.role) : 'Role unknown')

/** The champion picked: who plays it, and how it goes. */
export function ChampionHero({ c }: { c: TeamChampion }) {
  const [first, second] = c.players
  return (
    <Hero
      mark={c.role ?? 'crown'}
      title={laneOf(c)}
      sub="From their own games in this window."
      name={c.champion}
      note={`Picked in ${numberOf(c.picked).value} (${xOfN(c.picked)})`}
      test={<LaneLeaders champion={c.champion} role={c.role} label="Who beats it in lane?" />}
      ground={useSplash(c.champion)}
      stats={[
        { label: 'Won', ...numberOf(c.won) },
        { label: 'On blue', ...numberOf(c.blue) },
        { label: 'First pick', ...numberOf(c.first_pick) },
      ]}
    >
      {first && `${first.name} plays it${second ? `, ${second.name} too` : ''}.`}
    </Hero>
  )
}

/** The two tiles beside it: who it is picked with, and who is hard for it in lane; undefined while that loads. */
export function useBeside(c: TeamChampion, team: string) {
  const { window } = usePageSearch()
  const lane = useLaneCounters(c.champion, c.role ? { role: c.role } : undefined, once)
  const hard = ok(lane.data)?.stronger[0]
  const mates = c.played_with.slice(0, hard || lane.isPending ? 1 : 2)
  const tiles: (ComponentProps<typeof PictureTile> | undefined)[] = mates.map((mate) => ({
    name: 'Picked with',
    call: {
      page: teamTarget(team, 'champions', { window, pick: mate.champion }),
      title: mate.champion,
      ...numberOf(mate.rate),
      art: <TileArt name={mate.champion} />,
    },
  }))
  if (lane.isPending) tiles.push(undefined)
  if (hard)
    tiles.push({
      name: 'Hard to lane against',
      call: {
        page: teamTarget(team, 'draft'),
        title: hard.champion,
        value: `+${hard.edge_gold}`,
        sample: `gold at 15:00, ${unitCount(hard.own_games)}`,
        league: hard.met.total ? `Ahead in ${xOfN(hard.met, 'meetings')}` : 'Never met',
        test: <Holds kind="lane_flag" />,
        art: <TileArt name={hard.champion} />,
      },
    })
  return { tiles, mates: mates.length }
}

const SPLIT = [
  { label: 'Games picked', of: 'picked' },
  { label: 'Won', of: 'won' },
  { label: 'On blue side', of: 'blue' },
  { label: 'As their first pick', of: 'first_pick' },
] as const

type ChampionCardProps = {
  c: TeamChampion
  /** how many of its partners stand in tiles above */
  shown?: number
  /** a second role, which has no hero of its own */
  other?: boolean
}

/** All the rest of it. */
export function ChampionCard({ c, shown = 0, other }: ChampionCardProps) {
  const mates = c.played_with.slice(shown)
  return (
    <Block
      mark={c.role ?? 'crown'}
      title={`How do they play ${c.champion}${other ? ` ${c.role}` : ''}?`}
      sub="From their own games in this window."
    >
      <div className="grid gap-6">
        {other && (
          <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4">
            {SPLIT.map(({ label, of }) => (
              <StatTile key={label} label={label} share={c[of]} unit="games" />
            ))}
          </ul>
        )}
        <div className="grid gap-x-10 gap-y-6 @xl:grid-cols-2 @5xl:grid-cols-3">
          <Part title="Picked in which game of a series">
            <SeriesBars games={c.by_game_number} />
          </Part>
          {c.players.length > 1 && (
            <Part title="Who plays it">
              <ul className="grid gap-1">
                {c.players.map((p) => (
                  <li
                    key={p.name}
                    data-tip={shareTip(`${p.name} on ${c.champion}`, p.rate)}
                    className="row-live -mx-1.5 flex items-baseline justify-between gap-3 rounded-sm px-1.5"
                  >
                    <span className="font-medium">
                      <PlayerFlag handle={p.name} />
                      {p.name}
                    </span>
                    <Share share={p.rate} unit="games" percent compact />
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {mates.length > 0 && (
            <Part title={shown ? 'Also picked with' : 'Picked with'}>
              <ul className="flex flex-wrap gap-4">
                {mates.map((p) => (
                  <li
                    key={p.champion}
                    data-tip={shareTip(`${c.champion} with ${p.champion}`, p.rate)}
                    className={cn(
                      'row-live -m-1 grid justify-items-center gap-1 rounded-sm p-1 text-caption',
                      greyClass(p.rate),
                    )}
                  >
                    <ChampionIcon name={p.champion} size={40} />
                    <ShareStack share={p.rate} />
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {c.ultimates_per_game !== null && (
            <Part title="Ultimates used">
              <p
                data-tip={tip(
                  `${c.ultimates_per_game} ultimates a game`,
                  `Mean of ${unitCount(c.detail_games)} with in-game detail`,
                )}
                className="row-live flex items-center gap-3 rounded-sm"
              >
                <Spells name={c.champion} size={40} ultimate />
                <span className="text-kpi leading-none font-semibold">{c.ultimates_per_game}</span>
                <span className="xn">a game, {unitCount(c.detail_games)}</span>
              </p>
            </Part>
          )}
          {c.first_items.length > 0 && (
            <Part
              title="First finished item"
              note={
                c.first_item_clock_s === null
                  ? undefined
                  : `usually at ${clock(c.first_item_clock_s)}, ${xOfN({ count: c.first_items[0].rate.total, total: c.detail_games })}`
              }
            >
              <ItemRow
                label={`First items on ${c.champion}`}
                items={c.first_items}
                what={`First finished item on ${c.champion}`}
              />
            </Part>
          )}
          {c.items.length > 0 && (
            <Part
              title="Items bought in the game"
              className={cn(c.players.length === 1 && '@5xl:col-span-2')}
            >
              <ItemRow
                label={`Items on ${c.champion}`}
                items={c.items}
                what={`Bought in the game on ${c.champion}`}
              />
            </Part>
          )}
        </div>
        {c.detail_games === 0 && (
          <p className="text-label text-faint">
            No in-game detail for these games yet: items and ultimates are not known.
          </p>
        )}
      </div>
    </Block>
  )
}
