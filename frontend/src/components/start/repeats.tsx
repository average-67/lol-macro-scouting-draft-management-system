import type { HabitsOut } from '@/api/generated'
import { IconShares } from '../shared/icon-shares'
import { Block, Note, SubHead } from '../shared/layout'
import { Holds } from '../shared/holds'
import { useLinks } from '@/hooks/use-links'
import { championShare } from './champion-share'
import { windowKey, WindowKind, windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { ban: 'banned', first_pick: 'first_picked' } as const

type RepeatsListProps = { h: HabitsOut }

/** Bans and first picks that repeat; what they pick most is in `Champions`. */
export function RepeatsList({ h }: RepeatsListProps) {
  const links = useLinks()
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
      title="First bans and picks"
      aside={
        windowKey(h.window) === WindowKind.all
          ? unitCount(h.games)
          : `${windowLabel(h.window)}, ${unitCount(h.games)}`
      }
      lead="Bar past the line: more often than the league."
      sub="In at least 2 games. Press one to see how they play it."
    >
      <div className="grid gap-4 @3xl:grid-cols-2">
        {groups.every(([, items]) => items.length === 0) && (
          <Note>No ban or first pick in at least 2 games.</Note>
        )}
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
