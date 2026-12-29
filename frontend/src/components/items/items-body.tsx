import type { ItemsOut, PlayerItems } from '@/api/generated'
import { useLineup } from '@/hooks/use-lineup'
import { Holds } from '@/components/shared/holds'
import { ItemRow, PickItem } from '@/components/shared/item-icon'
import { Hint } from '@/components/shared/hint'
import { gamesLine, tip } from '@/lib/stats/tip'
import { BarList } from '@/components/shared/bars'
import { IconShares } from '@/components/shared/icon-shares'
import { Block, Grid2, type Line, SubHead, Verdict } from '@/components/shared/layout'
import { GoLink } from '@/components/shared/go'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { usePick } from '@/hooks/use-pick'
import { percent, shareText, solid } from '@/lib/stats/shapes'
import { clock, sampleText } from '@/lib/text/format'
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
      lead: `${p.name} finishes a first item ${Math.abs(gap)} seconds ${gap < 0 ? 'earlier' : 'later'} than the league.`,
      rest: `${clock(own)} against ${clock(league)} for the role, ${sampleText(p.first_item_games)}.`,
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
        <span className="ml-auto text-label font-medium max-sm:ml-7 max-sm:basis-full">
          <PlayerFlag handle={p.name} />
          <GoLink go={player(p.name)}>{p.name}</GoLink>
        </span>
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
                <span className="flex gap-0.5">
                  {t.items.map((i) => (
                    <PickItem
                      key={i.item}
                      item={i.item}
                      icon={i.icon}
                      size={28}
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
  const [line, ...more] = pick ? builders(i.players, pick) : verdict(i.players)
  const unbuilt = !!pick && !line
  return (
    <>
      <Verdict
        line={line}
        more={more}
        empty={
          pick
            ? `Nobody builds ${pick} early in this window.`
            : "No player's first item comes 30 seconds earlier or later than the league's."
        }
      />
      <div className="mt-(--g)">
        <Block
          mark="potion"
          title="When is the first item finished?"
          aside={<Holds kind="first_item_clock" />}
          lead="Filled dot left of the hollow one: earlier than the league in the role."
          sub="Median game clock of the first finished item, 1,500 gold or more."
        >
          <FirstItemStrip players={i.players} />
        </Block>
      </div>
      <Grid2>
        {i.players.map((p) => (
          <PlayerBuild key={rolePlayer(p)} p={p} unbuilt={unbuilt} />
        ))}
      </Grid2>
    </>
  )
}
