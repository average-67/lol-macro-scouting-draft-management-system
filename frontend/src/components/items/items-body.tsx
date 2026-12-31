import type { ItemsOut, PlayerItems } from '@/api/generated'
import { useLineup } from '@/hooks/use-lineup'
import { Holds } from '@/components/shared/holds'
import { ItemRow, PickItem } from '@/components/shared/item-icon'
import { Hint } from '@/components/shared/hint'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, clock, nth } from '@/lib/text/format'
import { Status } from '@/components/page-head/page-head'
import { BarList } from '@/components/shared/bars'
import { Bento, Tile } from '@/components/shared/bento'
import { IconShares } from '@/components/shared/icon-shares'
import { GoLink } from '@/components/shared/go'
import { Block, SubHead } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { useFive } from '@/hooks/use-five'
import { usePick } from '@/hooks/use-pick'
import { FirstItemStrip } from './first-item-strip'
import { FirstItemHero, gapsOf, GapTile, PickedItem, UsualItem } from './items-answer'

const LATER = [2, 3, 4]

const rolePlayer = (p: PlayerItems) => `${p.role}-${p.name}`

type PlayerBuildProps = { p: PlayerItems; unbuilt: boolean }

function PlayerBuild({ p, unbuilt }: PlayerBuildProps) {
  const { player } = useLineup()
  return (
    <Block
      mark="potion"
      title={`What does ${p.name} build?`}
      lead={
        <>
          <span className="capitalize">{p.role}</span>, most built first.
        </>
      }
      aside={
        <>
          <PlayerFlag handle={p.name} />
          <GoLink go={player(p.name)}>{p.name}</GoLink>
        </>
      }
      sub="Each count is out of the games with item detail where they finished that part."
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(13.5rem,1fr))] content-start gap-x-4 gap-y-5">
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
              tip: tip(
                t.items.map((i) => i.item).join(', then '),
                gamesLine(t.rate),
                `${p.name}'s first two items`,
              ),
            }))}
          />
        </section>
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
                    tip: tip(
                      x.item,
                      gamesLine(x.rate),
                      `${p.name}'s ${nth(place)} finished item, usually at ${clock(x.clock_s)}`,
                    ),
                  }))}
                />
              </section>
            )
          )
        })}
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
      </div>
    </Block>
  )
}

export function ItemsBody({ i }: { i: ItemsOut }) {
  const { pick } = usePick('item')
  const five = useFive()
  if (!five) return <Status pending />
  const [top, next] = gapsOf(i.players, five)
  const usual = top?.p.first_items[0]
  const beside = [next, usual].filter(Boolean).length
  const unbuilt =
    !!pick && !i.players.some((p) => [...p.first_items, ...p.later].some((x) => x.item === pick))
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
      {i.players.map((p, at) => (
        <Tile
          key={rolePlayer(p)}
          id={rolePlayer(p)}
          span={at % 2 === 0 && at === i.players.length - 1 ? 12 : 6}
        >
          <PlayerBuild p={p} unbuilt={unbuilt} />
        </Tile>
      ))}
    </Bento>
  )
}
