import type { HabitsOut } from '@/api/generated'
import { Block } from '../shared/layout'
import { Holds } from '../shared/holds'
import { IconTiles } from './icon-tiles'
import { windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { ban: 'banned', first_pick: 'first_picked' } as const

type RepeatsListProps = { h: HabitsOut }

/** Bans and first picks that repeat, as icon tiles: the bar is the team's share, the tick the league's. What they pick most is in `Champions`. */
export function RepeatsList({ h }: RepeatsListProps) {
  if (!h.repeats.some((r) => r.kind !== 'pick')) return null
  const tiles = (kind: keyof typeof HOW) =>
    topRepeats(h, kind).map((r) => ({
      champion: r.champion,
      share: r.rate,
      league: r.league,
      how: HOW[kind],
    }))
  const groups = [
    ['Bans', tiles('ban'), 'bg-chart-2'],
    ['First picks', tiles('first_pick'), 'bg-primary'],
  ] as const
  return (
    <Block
      mark="ban"
      title="What do they ban and pick first?"
      aside={
        <span className="xn">
          {windowLabel(h.window)}, {unitCount(h.games)}
        </span>
      }
      lead="Bar past the line: more often than the league."
      sub="Bans and first picks in at least 2 games."
    >
      <div className="grid gap-4 @3xl:grid-cols-2">
        {groups
          .filter(([, items]) => items.length > 0)
          .map(([name, items, tone]) => (
            <div key={name} className="grid gap-2">
              <h4 className="text-label font-medium text-muted-foreground">
                {name} {name === 'Bans' && <Holds kind="ban_line" />}
              </h4>
              <IconTiles label={`${name} that repeat`} items={items} tone={tone} />
            </div>
          ))}
      </div>
    </Block>
  )
}
