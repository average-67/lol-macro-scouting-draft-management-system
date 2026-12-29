import type { HabitsOut } from '@/api/generated'
import { IconShares } from '../shared/icon-shares'
import { Block, SubHead } from '../shared/layout'
import { Holds } from '../shared/holds'
import { useLinks } from '@/hooks/use-links'
import { championShare } from './champion-share'
import { windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { pick: 'picked', ban: 'banned', first_pick: 'first_picked' } as const

/** Every repeat as an icon tile: the bar is the team's share, the tick the league's. */
type RepeatsListProps = { h: HabitsOut; title?: string; of?: string }

export function RepeatsList({ h, title = 'Which bans and picks repeat?', of }: RepeatsListProps) {
  const links = useLinks(of)
  if (h.repeats.length === 0) return null
  const tiles = (kind: HabitsOut['repeats'][number]['kind']) =>
    topRepeats(h, kind).map((r) =>
      championShare({
        champion: r.champion,
        share: r.rate,
        league: r.league,
        how: HOW[kind],
        link: links.champion(r.champion),
      }),
    )
  const groups = [
    ['Picks', tiles('pick')],
    ['Bans', tiles('ban')],
    ['First picks', tiles('first_pick')],
  ] as const
  return (
    <Block
      mark="crown"
      title={title}
      aside={
        <span className="xn ml-auto">
          {windowLabel(h.window)}, {unitCount(h.games)}
        </span>
      }
      lead="Bar past the line: more often than the league."
      sub="Picks, bans and first picks in at least 2 games."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {groups
          .filter(([, items]) => items.length > 0)
          .map(([name, items]) => (
            <div key={name}>
              <SubHead>
                {name} {name === 'Bans' && <Holds kind="ban_line" />}
              </SubHead>
              <IconShares label={`${name} that repeat`} items={items} />
            </div>
          ))}
      </div>
    </Block>
  )
}
