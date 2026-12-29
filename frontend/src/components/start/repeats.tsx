import type { HabitsOut } from '@/api/generated'
import { IconShares } from '../shared/icon-shares'
import { Block, SubHead } from '../shared/layout'
import { Holds } from '../shared/holds'
import { useLinks } from '@/hooks/use-links'
import { championShare } from './champion-share'
import { windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { ban: 'banned', first_pick: 'first_picked' } as const

type RepeatsListProps = { h: HabitsOut }

/** Bans and first picks that repeat; what they pick most is in `Champions`. */
export function RepeatsList({ h }: RepeatsListProps) {
  const links = useLinks()
  if (!h.repeats.some((r) => r.kind !== 'pick')) return null
  const tiles = (kind: keyof typeof HOW) =>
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
    ['Bans', tiles('ban')],
    ['First picks', tiles('first_pick')],
  ] as const
  return (
    <Block
      mark="ban"
      title="What do they ban and pick first?"
      aside={
        <span className="xn ml-auto">
          {windowLabel(h.window)}, {unitCount(h.games)}
        </span>
      }
      lead="Bar past the line: more often than the league."
      sub="In at least 2 games. Pick one to see how they play it."
    >
      <div className="grid gap-4 @3xl:grid-cols-2">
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
