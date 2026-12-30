import { Fragment } from 'react'
import type { ItemCount, PlayerItems } from '@/api/generated'
import { TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, PictureTile } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { ItemIcon } from '@/components/shared/item-icon'
import { PlayerName } from '@/components/players/player-name'
import { PlayerName as PlayerLink } from '@/components/shared/names'
import { mainOf, useFive } from '@/hooks/use-five'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { itemImage } from '@/lib/game/ddragon'
import { teamTarget } from '@/lib/nav/nav'
import { numberOf, percent, solid } from '@/lib/stats/shapes'
import { clock, clockGap, sampleText, capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

const CLEAR_GAP = 30 // seconds

type Gap = { p: PlayerItems; own: number; league: number; gap: number }

/** Whose first item comes at another time than the league's: the players of today first, then the widest gap. */
export const gapsOf = (players: PlayerItems[], five: { name: string }[]): Gap[] => {
  const here = (p: PlayerItems) => Number(five.some((x) => x.name === p.name))
  return players
    .flatMap((p) => {
      const { first_item_clock_s: own, league_first_item_clock_s: league } = p
      if (own === null || league === null || !solid(p.first_item_games)) return []
      return [{ p, own, league, gap: Math.round(own - league) }]
    })
    .sort((a, b) => here(b.p) - here(a.p) || Math.abs(b.gap) - Math.abs(a.gap))
}

/** Who builds an item, the most often first. */
const buildersOf = (players: PlayerItems[], item: string) =>
  players
    .flatMap((p) => {
      const built =
        p.first_items.find((i) => i.item === item) ??
        p.boots.find((i) => i.item === item) ??
        p.first_two.find((t) => t.items.some((i) => i.item === item))
      if (!built) return []
      const as =
        'items' in built ? 'in the first two' : p.boots.includes(built) ? 'as first boots' : 'first'
      const icon = 'items' in built ? built.items.find((i) => i.item === item)!.icon : built.icon
      return [{ name: p.name, as, icon, rate: built.rate }]
    })
    .sort((a, b) => percent(b.rate) - percent(a.rate))

type Builder = { name: string; as: string }

/** "B builds it first. A, C build it in the first two." */
const BuildLine = ({ builders }: { builders: Builder[] }) =>
  [...new Set(builders.map((b) => b.as))].map((as) => {
    const names = builders.filter((b) => b.as === as).map((b) => b.name)
    return (
      <Fragment key={as}>
        {names.map((name, i) => (
          <Fragment key={name}>
            {i > 0 && ', '}
            <PlayerLink name={name} />
          </Fragment>
        ))}{' '}
        {names.length > 1 ? 'build' : 'builds'} it {as}.{' '}
      </Fragment>
    )
  })

type PickedProps = { players: PlayerItems[]; item: string }

/** The item picked: who builds it, and how early. */
export function PickedItem({ players, item }: PickedProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const five = useFive()
  const builders = buildersOf(players, item)
  const [first] = builders
  return (
    <Hero
      mark="potion"
      title="Who builds it early?"
      name={
        <span className="flex items-center gap-4">
          {first && <ItemIcon item={item} icon={first.icon} size={56} quiet />}
          {item}
        </span>
      }
      ground={useSplash(mainOf(five, first?.name))}
      stats={builders.slice(0, 3).map((b) => ({ label: b.name, ...numberOf(b.rate) }))}
      actions={[{ label: 'All items', to: teamTarget(team, 'items', { window }) }]}
    >
      {first ? <BuildLine builders={builders} /> : `Nobody builds ${item} early in this window.`}
    </Hero>
  )
}

/** The player whose first item stands out. */
export function FirstItemHero({ top, games }: { top?: Gap; games: number }) {
  const ground = useSplash(mainOf(useFive(), top?.p.name))
  if (!top)
    return (
      <Hero mark="potion" title="Whose first item stands out?" name="Too few games">
        No player can be compared with the league yet: the most anyone has with item detail is{' '}
        {unitCount(games)}.
      </Hero>
    )
  const { p, own, league, gap } = top
  return (
    <Hero
      mark="potion"
      title="Whose first item stands out?"
      lead="The widest gap to the league in the same role."
      sub="Median game clock of the first finished item, 1,500 gold or more."
      name={
        <PlayerName name={p.name}>
          <PlayerLink name={p.name} />
        </PlayerName>
      }
      note={capitalise(p.role)}
      test={<Holds kind="first_item_clock" />}
      ground={ground}
      stats={[
        {
          label: 'Usual time',
          value: clock(own),
          sample: sampleText(p.first_item_games),
          league: `league ${clock(league)}`,
        },
        { label: 'By 12:00', ...numberOf(p.first_item_by_12) },
      ]}
    >
      {Math.abs(gap) < CLEAR_GAP
        ? `No first item of theirs comes ${clock(CLEAR_GAP)} faster or slower than the league’s.`
        : `Finishes a first item ${clockGap(own, league)} than the league.`}
    </Hero>
  )
}

/** Another player off the league's time. */
export function GapTile({ p, own, league }: Gap) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const champion = mainOf(useFive(), p.name)
  return (
    <PictureTile
      name="First finished item"
      call={{
        page: teamTarget(team, 'players', { window, player: p.name }),
        title: p.name,
        value: clock(own),
        league: `league ${clock(league)}`,
        sample: clockGap(own, league) || '',
        tip: sampleText(p.first_item_games),
        art: champion && <TileArt name={champion} />,
      }}
    />
  )
}

type UsualProps = { player: string; first: ItemCount }

/** What that player finishes first; it picks the item. */
export function UsualItem({ player, first }: UsualProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  return (
    <PictureTile
      name={`${player} builds first`}
      call={{
        page: teamTarget(team, 'items', { window, item: first.item }),
        title: first.item,
        ...numberOf(first.rate),
        art: (
          <img
            src={itemImage(first.icon)}
            alt=""
            className="turn absolute top-1/2 right-8 size-16 -translate-y-1/2 rounded-md"
          />
        ),
      }}
    />
  )
}
