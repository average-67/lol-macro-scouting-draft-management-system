import { Swords } from 'lucide-react'
import type { ComponentProps } from 'react'
import { type Share, type TeamChampion, useLaneCounters } from '@/api/generated'
import {
  ChampionIcon,
  Spells,
  TileArt,
  useSplash,
} from '@/components/shared/pictures/champion-icon'
import { ShareColumns } from '@/components/shared/charts/share-columns'
import { Hero, type PictureTile } from '@/components/shared/cards/hero'
import { Holds } from '@/components/shared/cards/holds'
import { ItemRow } from '@/components/shared/pictures/item-icon'
import { withCounts } from '@/components/shared/charts/share'
import { LaneLeaders } from '@/components/shared/cards/lane-leaders'
import { Block, Part } from '@/components/shared/layout/block'
import { PlayerName } from '@/components/shared/layout/names'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { BarList } from '@/components/shared/charts/bars'
import { ICON_SIZE, IconShares } from '@/components/shared/charts/icon-shares'
import { Figure, Stat, Stats } from '@/components/shared/cards/stat'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { GREY_UNDER, numberOf, percentText, shareText, xOfN } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise, clock } from '@/lib/text/format'
import { signedText, unitCount } from '@/lib/text/units'

const laneOf = (c: TeamChampion) => (c.role ? capitalise(c.role) : 'Role unknown')

export function ChampionHero({ c }: { c: TeamChampion }) {
  const [first, second] = c.players
  return (
    <Hero
      mark="crown"
      title={laneOf(c)}
      sub="From their own games in this window."
      name={c.champion}
      note={withCounts(`Picked ${shareText(c.picked)}`)}
      test={<LaneLeaders champion={c.champion} role={c.role} label="Lane counters" />}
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

type MetProps = { share: Share }

const Met = ({ share }: MetProps) => {
  const said = `When they met, ahead in ${xOfN(share, 'games')}`
  return (
    <span {...tipOn(said)} className="relative w-fit">
      <Swords aria-hidden className="mr-1 inline size-3.5 align-[-0.125rem]" />
      <span aria-hidden>{percentText(share)}</span>
      <span className="sr-only">
        {percentText(share)}, {said}
      </span>
    </span>
  )
}

export function useBeside(c: TeamChampion) {
  const links = useLinks()
  const lane = useLaneCounters(c.champion, c.role ? { role: c.role } : undefined, once)
  const hard = ok(lane.data)?.stronger[0]
  const mates = c.played_with.slice(0, hard || lane.isPending ? 1 : 2)
  const tiles: (ComponentProps<typeof PictureTile> | undefined)[] = mates.map((mate) => ({
    name: 'Picked with',
    call: {
      page: links.champion(mate.champion),
      title: mate.champion,
      ...numberOf(mate.rate),
      word: 'games',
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
        sample: 'gold at 15:00',
        tip: `Mean of ${unitCount(hard.own_games)}`,
        league: hard.met.total ? <Met share={hard.met} /> : 'Never met',
        test: <Holds kind="lane_flag" />,
        art: <TileArt name={hard.champion} />,
      },
    })
  return { tiles, mates: mates.length }
}

const SPLIT = [
  { label: 'Picked', of: 'picked', fill: 'bg-(--kind-smoke)' },
  { label: 'Won', of: 'won', fill: 'bg-(--kind-recon)' },
  { label: 'On blue', of: 'blue', fill: 'bg-rift-blue' },
  { label: 'First pick', of: 'first_pick', fill: 'bg-(--kind-flash)' },
] as const

const COLUMN = 'grid min-w-0 content-start gap-6 empty:hidden'

type ChampionCardProps = {
  c: TeamChampion
  shown?: number
  other?: boolean
}

export function ChampionCard({ c, shown = 0, other }: ChampionCardProps) {
  const mates = c.played_with.slice(shown)
  const links = useLinks()
  const { player } = useLineup()
  return (
    <Block
      mark="crown"
      title={`${c.champion}${other ? ` ${c.role}` : ''} stats`}
      sub="From their own games in this window."
    >
      <div className="grid gap-6">
        {other && (
          <Stats label={`${c.champion} in numbers`}>
            {SPLIT.map(({ label, of, fill }) => (
              <Stat key={label} label={label} share={c[of]} fill={fill} />
            ))}
          </Stats>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-x-10 gap-y-6">
          <div className="flex min-w-0 flex-col">
            <Part title="Picks by game of a series" className="flex grow flex-col *:last:grow">
              <ShareColumns
                label="Picks by game of a series"
                unit="games"
                bars={[{ name: 'Picked', look: 'bg-bar' }]}
                items={c.by_game_number.map((g, i) => ({
                  key: String(i),
                  name: `Game ${i + 1}`,
                  shares: [g],
                }))}
              />
            </Part>
          </div>
          <div className={COLUMN}>
            {c.players.length > 1 && (
              <Part title="Players">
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
                    tip: shareCard(p.champion, p.rate, {
                      sub: `Picked with ${c.champion}`,
                    }),
                    link: links.champion(p.champion),
                  }))}
                />
              </Part>
            )}
          </div>
          <div className={COLUMN}>
            {c.ultimates_per_game !== null && (
              <Part title="Ultimates used">
                <p
                  {...tipOn({
                    title: 'Ultimates a game',
                    value: String(c.ultimates_per_game),
                    count: `Mean of ${unitCount(c.detail_games)} with in-game detail`,
                    few: c.detail_games < GREY_UNDER,
                  })}
                  tabIndex={0}
                  className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Spells name={c.champion} size={40} ultimate />
                  <Figure value={c.ultimates_per_game} sample="a game" />
                </p>
              </Part>
            )}
            {c.first_items.length > 0 && (
              <Part
                title="First finished item"
                note={
                  c.first_item_clock_s === null
                    ? undefined
                    : `usually at ${clock(c.first_item_clock_s)}`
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
