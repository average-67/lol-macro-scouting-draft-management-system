import type { TeamChampion } from '@/api/generated'
import { ChampionIcon, LoadingArt, Spells } from '@/components/shared/champion-icon'
import { ItemRow } from '@/components/shared/item-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block, Part } from '@/components/shared/layout'
import { StatTile } from '@/components/shared/plots'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share, ShareStack } from '@/components/shared/share'
import { pct, xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { shareTip, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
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

export function ChampionCard({ c }: { c: TeamChampion }) {
  return (
    <Block
      mark={c.role ?? 'crown'}
      title={c.champion}
      sub="From their own games in this window."
      aside={
        <>
          <span className="text-label text-muted-foreground capitalize">{c.role}</span>
          <LaneLeaders champion={c.champion} role={c.role} label="Who beats it in lane?" />
        </>
      }
    >
      <div className="grid h-full gap-x-8 gap-y-6 @3xl:grid-cols-[auto_minmax(0,1fr)]">
        <LoadingArt
          name={c.champion}
          className="h-full max-h-120 min-h-80 w-44 rounded-lg object-cover @max-3xl:hidden"
        />
        <div className="grid min-w-0 content-start gap-6">
          <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4">
            {[
              { label: 'Games picked', share: c.picked, tone: undefined },
              { label: 'Won', share: c.won },
              { label: 'On blue side', share: c.blue, tone: 'border-rift-blue from-rift-blue/20' },
              { label: 'As their first pick', share: c.first_pick, tone: undefined },
            ].map((k) => (
              <StatTile key={k.label} {...k} unit="games" />
            ))}
          </ul>
          <div className="grid gap-x-10 gap-y-6 @xl:grid-cols-2">
            <Part title="Picked in which game of a series">
              <SeriesBars games={c.by_game_number} />
            </Part>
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
            <Part title="Picked with">
              <ul className="flex flex-wrap gap-4">
                {c.played_with.map((p) => (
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
                  <span className="text-kpi leading-none font-semibold">
                    {c.ultimates_per_game}
                  </span>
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
      </div>
    </Block>
  )
}
