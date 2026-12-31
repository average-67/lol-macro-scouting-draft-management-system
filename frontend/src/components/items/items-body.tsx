import type { ItemsOut, PlayerItems } from '@/api/generated'
import { useLineup } from '@/hooks/data/use-lineup'
import { Holds } from '@/components/shared/cards/holds'
import { ItemRow, PickItem } from '@/components/shared/pictures/item-icon'
import { Hint } from '@/components/shared/tips/hint'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise, clock, nth } from '@/lib/text/format'
import { Status } from '@/components/page-head/page-head'
import { BarList } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { IconShares } from '@/components/shared/charts/icon-shares'
import { GoLink } from '@/components/shared/layout/go'
import { Block, SubHead } from '@/components/shared/layout/block'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { Share } from '@/components/shared/charts/share'
import { mainOf, useFive } from '@/hooks/data/use-five'
import { usePick } from '@/hooks/address/use-pick'
import { FirstItemStrip } from './first-item-strip'
import { buildersOf, FirstItemHero, gapsOf, GapTile, PickedItem, UsualItem } from './items-answer'

const LATER = [2, 3, 4]

type PlayerBuildProps = {
  players: PlayerItems[]
  p: PlayerItems
  unbuilt: boolean
  onPick: (name: string) => void
}

function PlayerBuild({ players, p, unbuilt, onPick }: PlayerBuildProps) {
  const { player } = useLineup()
  const five = useFive()
  return (
    <Block
      mark="potion"
      title={`What does ${p.name} build?`}
      lead="Most built first."
      aside={<GoLink go={player(p.name)}>All about {p.name}</GoLink>}
      sub="Each count is out of the games with item detail where they finished that part."
    >
      <PickTiles
        beside
        label="Players"
        value={p.name}
        onPick={onPick}
        tiles={players.map((x) => {
          const champion = mainOf(five, x.name)
          return {
            key: x.name,
            name: x.name,
            image: champion && <ChampionIcon name={champion} player={x.name} size={48} />,
            note: capitalise(x.role),
          }
        })}
      />
      <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(13.5rem,1fr))] content-start gap-x-4 gap-y-5 @4xl:grid-cols-4">
        <section>
          <SubHead>First finished item</SubHead>
          <ItemRow
            label={`First items of ${p.name}`}
            items={p.first_items}
            what={`${p.name}'s first finished item`}
            pickable
            unbuilt={unbuilt}
          />
        </section>
        <section>
          <SubHead>First boots</SubHead>
          <ItemRow
            label={`Boots of ${p.name}`}
            items={p.boots}
            what={`${p.name}'s first boots`}
            pickable
            unbuilt={unbuilt}
          />
        </section>
        <section>
          <SubHead>First two items</SubHead>
          <IconShares
            label={`First two items of ${p.name}`}
            items={p.first_two.map((t) => ({
              key: t.items.map((i) => i.item).join(),
              icon: (
                <span className="flex gap-1.5">
                  {t.items.map((i) => (
                    <PickItem
                      key={i.item}
                      item={i.item}
                      icon={i.icon}
                      size={24}
                      unbuilt={unbuilt}
                    />
                  ))}
                </span>
              ),
              share: t.rate,
              tip: shareCard(t.items.map((i) => i.item).join(' and '), t.rate),
            }))}
          />
        </section>
        {p.runes.length > 0 && (
          <section>
            <SubHead>
              <Hint tip="The data has no rune pages. These three leave an item behind, so their counts are a minimum.">
                Small runes seen
              </Hint>
            </SubHead>
            <BarList
              stacked
              unit="games"
              items={p.runes.map((r) => ({
                key: r.rune,
                label: r.rune,
                share: r.seen,
                text: <Share share={r.seen} unit="games" percent compact />,
                hint: 'A minimum, not every game',
              }))}
            />
          </section>
        )}
        {LATER.map((place) => {
          const items = p.later.filter((x) => x.place === place)
          return (
            items.length > 0 && (
              <section key={place}>
                <SubHead>{capitalise(nth(place))} item, usual time</SubHead>
                <IconShares
                  label={`${nth(place)} item of ${p.name}`}
                  items={items.map((x) => ({
                    key: x.item,
                    icon: <PickItem item={x.item} icon={x.icon} size={40} unbuilt={unbuilt} />,
                    name: clock(x.clock_s),
                    share: x.rate,
                    tip: shareCard(x.item, x.rate, {
                      sub: `${capitalise(nth(place))} finished item`,
                      rows: [{ name: 'Usually at', value: clock(x.clock_s) }],
                    }),
                  }))}
                />
              </section>
            )
          )
        })}
      </div>
    </Block>
  )
}

export function ItemsBody({ i }: { i: ItemsOut }) {
  const { pick } = usePick('item')
  const { pick: asked, setPick: setPlayer } = usePick('player')
  const five = useFive()
  if (!five) return <Status pending />
  const [top, next] = gapsOf(i.players, five)
  const usual = top?.p.first_items[0]
  const beside = [next, usual].filter(Boolean).length
  const unbuilt =
    !!pick && !i.players.some((p) => [...p.first_items, ...p.later].some((x) => x.item === pick))
  const builder = pick && buildersOf(i.players, pick)[0]?.name
  const open = i.players.find((p) => p.name === (asked ?? builder)) ?? i.players[0]
  return (
    <Bento page="items">
      <Tile id="answer" span={beside ? 8 : 12} tall={!!(pick || top)} narrow="row">
        {pick ? (
          <PickedItem key={pick} players={i.players} item={pick} />
        ) : (
          <FirstItemHero
            top={top}
            games={Math.max(0, ...i.players.map((p) => p.first_item_games.total))}
          />
        )}
      </Tile>
      {next && (
        <Tile id="next" span={4} tall={beside === 1}>
          <GapTile {...next} />
        </Tile>
      )}
      {usual && (
        <Tile id="usual" span={4} tall={beside === 1}>
          <UsualItem player={top.p.name} first={usual} />
        </Tile>
      )}
      <Tile id="first" span={12}>
        <Block
          mark="potion"
          title="When is the first item finished?"
          test={<Holds kind="first_item_clock" />}
          lead="Bright line: faster than the league in the role. Gray line: slower."
          sub="Median game clock of the first finished item, 1,500 gold or more."
        >
          <FirstItemStrip players={i.players} />
        </Block>
      </Tile>
      {open && (
        <Tile id="builds" span={12}>
          <PlayerBuild players={i.players} p={open} unbuilt={unbuilt} onPick={setPlayer} />
        </Tile>
      )}
    </Bento>
  )
}
