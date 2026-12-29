import type { ReactNode } from 'react'
import type { TeamChampion } from '@/api/generated'
import { useLineup } from '@/hooks/use-lineup'
import { ChampionIcon, LoadingArt, Spells } from '@/components/shared/champion-icon'
import { ItemRow } from '@/components/shared/item-icon'
import { PlayerFlag } from '@/components/shared/player-flag'
import { BarList } from '@/components/shared/bars'
import { IconShares, ICON_SIZE } from '@/components/shared/icon-shares'
import { SubHead } from '@/components/shared/layout'
import { fewKey } from '@/components/shared/legend'
import { Figure, Stat, Stats } from '@/components/shared/stat'
import { Card } from '@/components/ui/card'
import { useLinks } from '@/hooks/use-links'
import { xOfN } from '@/lib/stats/shapes'
import { fewNote, shareTip, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

type PartProps = { title: string; note?: string; wide?: boolean; children: ReactNode }

function Part({ title, note, wide, children }: PartProps) {
  return (
    <section className={cn('min-w-0', wide && 'md:col-span-2')}>
      <SubHead>
        {title}
        {note && <span className="font-normal text-faint">, {note}</span>}
      </SubHead>
      {children}
    </section>
  )
}

export function ChampionCard({ c }: { c: TeamChampion }) {
  const links = useLinks()
  const { player } = useLineup()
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
          <Stats label={`${c.champion} in numbers`}>
            {[
              { label: 'Games picked', share: c.picked },
              { label: 'Won', share: c.won },
              { label: 'On blue side', share: c.blue },
              { label: 'As their first pick', share: c.first_pick },
            ].map((k) => (
              <Stat
                key={k.label}
                label={k.label}
                share={k.share}
                unit="games"
                title={`${c.champion}: ${k.label.toLowerCase()}`}
              />
            ))}
          </Stats>
          <div data-few={fewKey('games')}>
            <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
              <Part title="Picked in which game of a series">
                <BarList
                  stacked
                  unit="games"
                  items={c.by_game_number.map((g, i) => ({
                    key: String(i),
                    label: `Game ${i + 1}`,
                    name: `Game ${i + 1} of a series`,
                    share: g,
                  }))}
                />
              </Part>
              <Part title="Who plays it">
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
              <Part title="Picked with">
                <IconShares
                  label={`Picked with ${c.champion}`}
                  items={c.played_with.map((p) => ({
                    key: p.champion,
                    icon: <ChampionIcon name={p.champion} size={ICON_SIZE} />,
                    name: p.champion,
                    share: p.rate,
                    tip: shareTip(`${c.champion} with ${p.champion}`, p.rate),
                    link: links.champion(p.champion),
                  }))}
                />
              </Part>
              {c.ultimates_per_game !== null && (
                <Part title="Ultimates used">
                  <p
                    data-tip={tip(
                      `${c.ultimates_per_game} ultimates a game`,
                      `Mean of ${unitCount(c.detail_games)} with in-game detail${fewNote(c.detail_games)}`,
                    )}
                    tabIndex={0}
                    className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Spells name={c.champion} size={40} ultimate />
                    <Figure
                      value={c.ultimates_per_game}
                      sample={`a game, ${unitCount(c.detail_games)}`}
                    />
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
                <Part wide title="Items bought in the game">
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
      </section>
    </Card>
  )
}
