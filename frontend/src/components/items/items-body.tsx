import type { ItemsOut, PlayerItems } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { ItemRow, PickItem } from '@/components/shared/item-icon'
import { Hint } from '@/components/shared/hint'
import { gamesLine, tip } from '@/lib/stats/tip'
import { Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Part } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { useFive } from '@/hooks/use-five'
import { usePick } from '@/hooks/use-pick'
import { greyClass } from '@/lib/stats/count'
import { cn } from '@/lib/utils'
import { FirstItemStrip } from './first-item-strip'
import { FirstItemHero, gapsOf, GapTile, PickedItem, UsualItem } from './items-answer'

const rolePlayer = (p: PlayerItems) => `${p.role}-${p.name}`

function PlayerBuild({ p }: { p: PlayerItems }) {
  return (
    <Block
      mark={p.role ?? 'potion'}
      title={`What does ${p.name} build?`}
      lead={
        <>
          <PlayerFlag handle={p.name} />
          <span className="capitalize">{p.role}</span>, most built first.
        </>
      }
      sub="Each count is out of the games with item detail where they finished that part."
    >
      <div className="grid gap-x-8 gap-y-5 @md:grid-cols-2">
        <Part title="First finished item">
          <ItemRow
            label={`First items of ${p.name}`}
            items={p.first_items}
            what={`${p.name}'s first finished item`}
            pickable
          />
        </Part>
        <Part title="First boots">
          <ItemRow
            label={`Boots of ${p.name}`}
            items={p.boots}
            what={`${p.name}'s first boots`}
            pickable
          />
        </Part>
        <Part title="First two items">
          <ul className="grid gap-2">
            {p.first_two.map((t) => (
              <li
                key={t.items.map((i) => i.item).join()}
                data-tip={tip(
                  t.items.map((i) => i.item).join(', then '),
                  gamesLine(t.rate),
                  `${p.name}'s first two items`,
                )}
                className={cn(
                  'row-live -mx-1 flex items-center gap-1.5 rounded-sm px-1 text-caption',
                  greyClass(t.rate),
                )}
              >
                {t.items.map((i) => (
                  <PickItem key={i.item} item={i.item} icon={i.icon} size={28} />
                ))}
                <Share share={t.rate} unit="games" compact className="ml-1.5" />
              </li>
            ))}
          </ul>
        </Part>
        {p.runes.length > 0 && (
          <Part
            title={
              <Hint tip="The data has no rune pages. These three leave an item behind, so their counts are a minimum.">
                Small runes seen
              </Hint>
            }
          >
            <ul className="grid gap-1 text-label">
              {p.runes.map((r) => (
                <li
                  key={r.rune}
                  data-tip={tip(
                    r.rune,
                    `Seen in ${gamesLine(r.seen)}`,
                    'A minimum, not every game',
                  )}
                  className="row-live -mx-1 flex justify-between gap-3 rounded-sm px-1"
                >
                  <span>{r.rune}</span>
                  <Share share={r.seen} unit="games" compact />
                </li>
              ))}
            </ul>
          </Part>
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
  return (
    <Bento page="items">
      <Tile id="answer" span={beside ? 8 : 12} tall narrow="row">
        {pick ? (
          <PickedItem key={pick} players={i.players} item={pick} />
        ) : (
          <FirstItemHero top={top} />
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
          aside={<Holds kind="first_item_clock" />}
          lead="Dot left of the line: earlier than the league in the role."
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
          <PlayerBuild p={p} />
        </Tile>
      ))}
    </Bento>
  )
}
