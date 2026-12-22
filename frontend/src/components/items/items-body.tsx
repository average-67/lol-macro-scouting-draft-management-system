import type { ItemsOut, PlayerItems } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { ItemIcon, ItemRow } from '@/components/shared/item-icon'
import { Hint } from '@/components/shared/hint'
import { Block, Grid2, type Line } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { greyClass, xOfN } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'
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

const HEADING = 'mb-2 text-label font-medium text-muted-foreground'

function PlayerBuild({ p }: { p: PlayerItems }) {
  return (
    <Block
      title={p.name}
      aside={
        <span className="text-label text-muted-foreground capitalize">
          <PlayerFlag handle={p.name} />
          {p.role}
        </span>
      }
    >
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <section>
          <h3 className={HEADING}>First finished item</h3>
          <ItemRow label={`First items of ${p.name}`} items={p.first_items} />
        </section>
        <section>
          <h3 className={HEADING}>First boots</h3>
          <ItemRow label={`Boots of ${p.name}`} items={p.boots} />
        </section>
        <section>
          <h3 className={HEADING}>First two items</h3>
          <ul className="grid gap-2">
            {p.first_two.map((t) => (
              <li
                key={t.items.map((i) => i.item).join()}
                className={cn('flex items-center gap-1.5 text-caption', greyClass(t.rate))}
              >
                {t.items.map((i) => (
                  <ItemIcon key={i.item} item={i.item} icon={i.icon} size={28} />
                ))}
                <Share share={t.rate} unit="games" compact className="ml-1.5" />
              </li>
            ))}
          </ul>
        </section>
        {p.runes.length > 0 && (
          <section>
            <h3 className={HEADING}>
              <Hint tip="The data has no rune pages. These three leave an item behind, so their counts are a minimum.">
                Small runes seen
              </Hint>
            </h3>
            <ul className="grid gap-1 text-label">
              {p.runes.map((r) => (
                <li key={r.rune} className="flex justify-between gap-3">
                  <span>{r.rune}</span>
                  <Share share={r.seen} unit="games" compact />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Block>
  )
}

export function ItemsBody({ i }: { i: ItemsOut }) {
  return (
    <>
      <VerdictLines
        lines={verdict(i.players)}
        empty="No player's first item comes 30 seconds sooner or later than the league's."
      />
      <div className="mt-(--g)">
        <Block
          mark="potion"
          title="When is the first item finished?"
          aside={<Holds kind="first_item_clock" />}
          sub="Median game clock of the first finished item (1,500 gold or more), beside the league's players in the role"
        >
          <FirstItemStrip players={i.players} />
        </Block>
      </div>
      <Grid2>
        {i.players.map((p) => (
          <PlayerBuild key={rolePlayer(p)} p={p} />
        ))}
      </Grid2>
    </>
  )
}
