import type { HabitsOut } from '@/api/generated'
import { IconShares } from '../shared/icon-shares'
import { Block, SubHead } from '../shared/layout'
import { Holds } from '../shared/holds'
import { championShare } from './champion-share'
import { windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { pick: 'picked', ban: 'banned', first_pick: 'first_picked' } as const

type RepeatsListProps = { h: HabitsOut }

export function RepeatsList({ h }: RepeatsListProps) {
  if (h.repeats.length === 0) return null
  const tiles = (kind: HabitsOut['repeats'][number]['kind']) =>
    topRepeats(h, kind).map((r) =>
      championShare({ champion: r.champion, share: r.rate, league: r.league, how: HOW[kind] }),
    )
  const groups = [
    ['Picks', tiles('pick')],
    ['Bans', tiles('ban')],
    ['First picks', tiles('first_pick')],
  ] as const
  return (
    <Block
      mark="ban"
      title="Which picks and bans repeat?"
      aside={
        <span className="xn ml-auto">
          {windowLabel(h.window)}, {unitCount(h.games)}
        </span>
      }
      lead="Bar past the line: more often than the league."
      sub="In at least 2 games. Pick one to see how they play it."
    >
      <div className="grid gap-4 @3xl:grid-cols-3">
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
