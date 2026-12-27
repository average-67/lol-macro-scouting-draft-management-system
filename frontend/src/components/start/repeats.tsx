import type { HabitsOut } from '@/api/generated'
import { Block } from '../shared/layout'
import { Holds } from '../shared/holds'
import { IconTiles } from './icon-tiles'
import { windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { pick: 'picked', ban: 'banned', first_pick: 'first_picked' } as const

/** Every repeat as an icon tile: the bar is the team's share, the tick the league's. */
type RepeatsListProps = { h: HabitsOut; title?: string }

export function RepeatsList({ h, title = 'Which bans and picks repeat?' }: RepeatsListProps) {
  if (h.repeats.length === 0) return null
  const tiles = (kind: HabitsOut['repeats'][number]['kind']) =>
    topRepeats(h, kind).map((r) => ({
      champion: r.champion,
      share: r.rate,
      league: r.league,
      how: HOW[kind],
    }))
  const groups = [
    ['Picks', tiles('pick'), 'bg-primary'],
    ['Bans', tiles('ban'), 'bg-chart-2'],
    ['First picks', tiles('first_pick'), 'bg-primary'],
  ] as const
  return (
    <Block
      mark="crown"
      title={title}
      aside={
        <span className="xn">
          {windowLabel(h.window)}, {unitCount(h.games)}
        </span>
      }
      lead="Bar past the line: more often than the league."
      sub="Picks, bans and first picks in at least 2 games."
    >
      <div className="grid gap-4 lg:grid-cols-3">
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
