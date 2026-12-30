import type { HabitsOut } from '@/api/generated'
import { Block, Note, SubHead } from '../shared/layout'
import { Holds } from '../shared/holds'
import { ShareBar } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { GoLink } from '@/components/shared/go'
import { Share as ShareText } from '@/components/shared/share'
import type { Go } from '@/lib/nav/go'
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { useLinks } from '@/hooks/use-links'
import { windowKey, WindowKind, windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'
import { topRepeats } from '@/lib/draft/repeats'

const HOW = { ban: 'Banned', first_pick: 'First picked' } as const

type RepeatTileProps = {
  r: HabitsOut['repeats'][number]
  how: string
  link?: Go
}

const RepeatTile = ({ r, how, link }: RepeatTileProps) => (
  <li
    {...tipOn<HTMLLIElement>(
      shareCard(r.champion, r.rate, {
        sub: how,
        league: r.league,
        picture: <ChampionIcon name={r.champion} size={36} bare />,
      }),
    )}
    className="relative flex items-center gap-2.5 overflow-hidden rounded-md bg-raised pr-2"
  >
    <ChampionIcon name={r.champion} size={52} />
    <span className="min-w-0">
      <GoLink go={link} whole className="block truncate leading-5 font-medium">
        {r.champion}
      </GoLink>
      <span className="text-caption">
        <ShareText share={r.rate} unit="games" percent compact />
      </span>
    </span>
    <ShareBar
      share={r.rate}
      league={r.league}
      sm
      className="absolute inset-x-0 bottom-0 rounded-none"
    />
  </li>
)

type RepeatsListProps = { h: HabitsOut }

/** Bans and first picks that repeat; what they pick most is in `Champions`. */
export function RepeatsList({ h }: RepeatsListProps) {
  const links = useLinks()
  const tiles = (kind: keyof typeof HOW) =>
    topRepeats(h, kind).map((r) => (
      <RepeatTile key={r.champion} r={r} how={HOW[kind]} link={links.champion(r.champion)} />
    ))
  const groups = [
    ['Bans', tiles('ban')],
    ['First picks', tiles('first_pick')],
  ] as const
  return (
    <Block
      mark="ban"
      title="Bans and first picks"
      aside={windowKey(h.window) === WindowKind.all ? undefined : windowLabel(h.window)}
      lead="Bar past the line: more often than the league."
      sub={`In at least 2 games, of ${unitCount(h.games)}. Press one to see how they play it.`}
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
              <ul aria-label={`${name} that repeat`} className="grid grid-cols-2 gap-2">
                {items}
              </ul>
            </div>
          ))}
      </div>
    </Block>
  )
}
