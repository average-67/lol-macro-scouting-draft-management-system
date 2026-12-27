import type { ReactNode } from 'react'
import type { TeamChampion } from '@/api/generated'
import { ChampionIcon, LoadingArt, Spells } from '@/components/shared/champion-icon'
import { HistoryPopover } from '@/components/shared/history-popover'
import { ItemRow } from '@/components/shared/item-icon'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Card } from '@/components/ui/card'
import { pct, xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { shareTip, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 text-label font-medium text-muted-foreground">
        {title}
        {note && <span className="font-normal text-faint">, {note}</span>}
      </h3>
      {children}
    </section>
  )
}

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
    <Card asChild className="mt-(--g) min-w-0 p-(--g)">
      <section
        aria-label={c.champion}
        className="grid gap-x-10 gap-y-6 lg:grid-cols-[auto_minmax(0,1fr)]"
      >
        <LoadingArt name={c.champion} className="h-80 w-44 rounded-md object-cover max-lg:hidden" />
        <div className="grid min-w-0 content-start gap-6">
          <header>
            <h2 className="flex items-center gap-2 text-section font-semibold">
              <span className="lg:hidden">
                <ChampionIcon name={c.champion} size={36} />
              </span>
              {c.champion}
              <span className="font-normal text-muted-foreground capitalize">{c.role}</span>
            </h2>
          </header>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {[
              { label: 'Games picked', rate: c.picked, extra: { how: 'picked' as const } },
              {
                label: 'Won',
                rate: c.won,
                extra: { how: 'picked' as const, result: 'won' as const },
              },
              {
                label: 'On blue side',
                rate: c.blue,
                extra: { how: 'picked' as const, side: 'blue' as const },
              },
              {
                label: 'As their first pick',
                rate: c.first_pick,
                extra: { how: 'first_picked' as const },
              },
            ].map((k) => (
              <div
                key={k.label}
                data-tip={shareTip(`${c.champion}: ${k.label.toLowerCase()}`, k.rate)}
                className="row-live -m-1.5 rounded-sm p-1.5"
              >
                <dt className="text-label text-muted-foreground">{k.label}</dt>
                <dd className="mt-1 text-lg font-semibold">
                  <HistoryPopover
                    title={`${c.champion}: ${k.label.toLowerCase()}`}
                    extra={{ champion: c.champion, ...k.extra }}
                  >
                    <Share share={k.rate} unit="games" percent compact />
                  </HistoryPopover>
                </dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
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
                    <HistoryPopover
                      title={`${p.name} on ${c.champion}`}
                      extra={{ player: p.name, champion: c.champion }}
                    >
                      <Share share={p.rate} unit="games" percent compact />
                    </HistoryPopover>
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
                    <Share share={p.rate} unit="games" compact />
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
      </section>
    </Card>
  )
}
