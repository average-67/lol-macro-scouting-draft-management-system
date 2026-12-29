import type { ComponentProps } from 'react'
import { type TeamChampion, useLaneCounters } from '@/api/generated'
import { ChampionIcon, Spells, TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, type PictureTile } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { ItemRow } from '@/components/shared/item-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block, Part } from '@/components/shared/layout'
import { PlayerName } from '@/components/shared/names'
import { PlayerFlag } from '@/components/shared/player-flag'
import { BarList } from '@/components/shared/bars'
import { ICON_SIZE, IconShares } from '@/components/shared/icon-shares'
import { Figure, Stat, Stats } from '@/components/shared/stat'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { numberOf, shareText } from '@/lib/stats/shapes'
import { fewNote, shareTip, tip } from '@/lib/stats/tip'
import { capitalise, clock, sampleText } from '@/lib/text/format'
import { signedText, unitCount } from '@/lib/text/units'

const laneOf = (c: TeamChampion) => (c.role ? capitalise(c.role) : 'Role unknown')

/** The champion picked: who plays it, and how it goes. */
export function ChampionHero({ c }: { c: TeamChampion }) {
  const [first, second] = c.players
  return (
    <Hero
      mark="crown"
      title={laneOf(c)}
      sub="From their own games in this window."
      name={c.champion}
      note={`Picked in ${shareText(c.picked)}`}
      test={<LaneLeaders champion={c.champion} role={c.role} label="Who beats it in lane?" />}
      ground={useSplash(c.champion)}
      stats={[
        { label: 'Won', ...numberOf(c.won) },
        { label: 'On blue', ...numberOf(c.blue) },
        { label: 'First pick', ...numberOf(c.first_pick) },
      ]}
    >
      {first && (
        <>
          <PlayerName name={first.name} /> plays it
          {second && (
            <>
              , <PlayerName name={second.name} /> too
            </>
          )}
          .
        </>
      )}
    </Hero>
  )
}

/** The two tiles beside it: who it is picked with, and who is hard for it in lane; undefined while that loads. */
export function useBeside(c: TeamChampion, team: string) {
  const { window } = usePageSearch()
  const links = useLinks()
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
        page: links.champion(hard.champion),
        title: hard.champion,
        value: signedText(hard.edge_gold),
        sample: `gold at 15:00, ${unitCount(hard.own_games)}`,
        league: hard.met.total ? `When they met: ahead in ${shareText(hard.met)}` : 'Never met',
        test: <Holds kind="lane_flag" />,
        art: <TileArt name={hard.champion} />,
      },
    })
  return { tiles, mates: mates.length }
}

const SPLIT = [
  { label: 'Picked', of: 'picked' },
  { label: 'Won', of: 'won' },
  { label: 'On blue', of: 'blue' },
  { label: 'First pick', of: 'first_pick' },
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
  const links = useLinks()
  const { player } = useLineup()
  return (
    <Block
      mark="crown"
      title={`How do they play ${c.champion}${other ? ` ${c.role}` : ''}?`}
      sub="From their own games in this window."
    >
      <div className="grid gap-6">
        {other && (
          <Stats label={`${c.champion} in numbers`}>
            {SPLIT.map(({ label, of }) => (
              <Stat key={label} label={label} share={c[of]} />
            ))}
          </Stats>
        )}
        <div className="gap-x-10 *:mb-6 *:break-inside-avoid *:last:mb-0 @xl:columns-2 @5xl:columns-3">
          <Part title="Picked in which game of a series">
            <BarList
              stacked
              unit="games"
              items={c.by_game_number.map((g, i) => ({
                key: String(i),
                label: `Game ${i + 1}`,
                name: `Game ${i + 1} of a series`,
                share: g,
              }))}
            />
          </Part>
          {c.players.length > 1 && (
            <Part title="Who plays it">
              <BarList
                stacked
                unit="games"
                items={c.players.map((p) => ({
                  key: p.name,
                  label: p.name,
                  name: `${p.name} on ${c.champion}`,
                  icon: <PlayerFlag handle={p.name} />,
                  link: player(p.name),
                  share: p.rate,
                }))}
              />
            </Part>
          )}
          {mates.length > 0 && (
            <Part title={shown ? 'Also picked with' : 'Picked with'}>
              <IconShares
                label={`Picked with ${c.champion}`}
                items={mates.map((p) => ({
                  key: p.champion,
                  icon: <ChampionIcon name={p.champion} size={ICON_SIZE} />,
                  name: p.champion,
                  share: p.rate,
                  tip: shareTip(`${c.champion} with ${p.champion}`, p.rate),
                  link: links.champion(p.champion),
                }))}
              />
            </Part>
          )}
          {c.ultimates_per_game !== null && (
            <Part title="Ultimates used">
              <p
                data-tip={tip(
                  `${c.ultimates_per_game} ultimates a game`,
                  `Mean of ${unitCount(c.detail_games)} with in-game detail${fewNote(c.detail_games)}`,
                )}
                tabIndex={0}
                className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Spells name={c.champion} size={40} ultimate />
                <Figure
                  value={c.ultimates_per_game}
                  sample={`a game, ${unitCount(c.detail_games)}`}
                />
              </p>
            </Part>
          )}
          {c.first_items.length > 0 && (
            <Part
              title="First finished item"
              note={
                c.first_item_clock_s === null
                  ? undefined
                  : `usually at ${clock(c.first_item_clock_s)}, ${sampleText({ count: c.first_items[0].rate.total, total: c.detail_games })}`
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
            <Part title="Items bought in the game">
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
