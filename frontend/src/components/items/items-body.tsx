import type { ItemsOut, PlayerItems } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { ItemRow, PickItem } from '@/components/shared/item-icon'
import { Hint } from '@/components/shared/hint'
import { gamesLine, tip } from '@/lib/stats/tip'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, type Line, Part } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { usePick } from '@/hooks/use-pick'
import { greyClass } from '@/lib/stats/count'
import { percent, shareText, solid, xOfN } from '@/lib/stats/shapes'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { FirstItemStrip } from './first-item-strip'

const CLEAR_GAP = 30

const rolePlayer = (p: PlayerItems) => `${p.role}-${p.name}`

function verdict(players: PlayerItems[]): Line[] {
  return players
    .flatMap((p) => {
      const { first_item_clock_s: own, league_first_item_clock_s: league } = p
      if (own === null || league === null || !solid(p.first_item_games)) return []
      const gap = Math.round(own - league)
      return Math.abs(gap) < CLEAR_GAP ? [] : [{ p, own, league, gap }]
    })
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
    .slice(0, 2)
    .map(({ p, own, league, gap }) => ({
      lead: `${p.name} finishes a first item ${Math.abs(gap)} seconds ${gap < 0 ? 'sooner' : 'later'} than the league.`,
      rest: `${clock(own)} against ${clock(league)} for the role, ${xOfN(p.first_item_games)}.`,
    }))
}

/** Who builds the picked item, the most often first. */
const builders = (players: PlayerItems[], item: string): Line[] =>
  players
    .flatMap((p) =>
      [
        { name: p.name, as: 'first', built: p.first_items.find((i) => i.item === item) },
        { name: p.name, as: 'as first boots', built: p.boots.find((i) => i.item === item) },
        {
          name: p.name,
          as: 'in the first two',
          built: p.first_two.find((t) => t.items.some((i) => i.item === item)),
        },
      ]
        .filter((x) => x.built)
        .slice(0, 1),
    )
    .sort((a, b) => percent(b.built!.rate) - percent(a.built!.rate))
    .map(({ name, as, built }) => ({
      lead: `${name} builds ${item} ${as}`,
      rest: `in ${shareText(built!.rate, 'games')}.`,
    }))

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
  return (
    <>
      <VerdictLines
        lines={pick ? builders(i.players, pick) : verdict(i.players)}
        empty={
          pick
            ? `Nobody builds ${pick} early in this window.`
            : "No player's first item comes 30 seconds sooner or later than the league's."
        }
      />
      <Bento page="items">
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
    </>
  )
}
