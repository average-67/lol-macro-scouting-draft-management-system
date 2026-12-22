import type { HabitsOut } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { Share } from '../shared/share'
import { Block } from '../shared/layout'
import { IconTiles } from './icon-tiles'
import { repeatLabel } from '@/lib/text/flags'
import { versusLeague } from '@/lib/text/verdict'
import { cn } from '@/lib/utils'

/** The first three repeats as plain lines: what they did, how often, and against the league. Records, no verdict. */
export function KeyFindings({ h }: { h: HabitsOut }) {
  const top = h.repeats.slice(0, 3)
  if (top.length === 0) return null
  return (
    <Block title="What they repeat" sub="Their top three, out of their games">
      <ol className="grid gap-2.5">
        {top.map((r) => (
          <li key={`${r.kind}-${r.champion}`} className="flex flex-wrap items-center gap-x-2.5">
            <ChampionIcon name={r.champion} size={28} banned={r.kind === 'ban'} />
            <span className="font-medium">{repeatLabel(r)}</span>
            <Share share={r.rate} unit="games" percent />
            <span className="text-label text-muted-foreground">
              {versusLeague(r.rate, r.league)}
            </span>
          </li>
        ))}
      </ol>
    </Block>
  )
}

const HOW = { pick: 'picked', ban: 'banned', first_pick: 'first_picked' } as const

/** Every repeat as an icon tile: the bar is the team's share, the tick the league's. */
type RepeatsListProps = { h: HabitsOut; limit?: number }

export function RepeatsList({ h, limit = 10 }: RepeatsListProps) {
  if (h.repeats.length === 0) return null
  const tiles = (kind: HabitsOut['repeats'][number]['kind']) =>
    h.repeats
      .filter((r) => r.kind === kind)
      .slice(0, limit)
      .map((r) => ({
        champion: r.champion,
        share: r.rate,
        league: r.league,
        how: HOW[kind],
      }))
  const groups = [
    ['Picks', tiles('pick'), 'bg-primary'],
    ['Bans', tiles('ban'), 'bg-chart-3'],
    ['First picks', tiles('first_pick'), 'bg-primary'],
  ] as const
  return (
    <Block
      title="Which bans and picks repeat?"
      sub="Picks, bans and first picks in at least 2 games; the tick is the league"
    >
      <div className={cn('grid gap-4', limit < 5 && 'lg:grid-cols-3')}>
        {groups
          .filter(([, items]) => items.length > 0)
          .map(([name, items, tone]) => (
            <div key={name} className="grid gap-2">
              <h4 className="text-label font-medium text-muted-foreground">{name}</h4>
              <IconTiles label={`${name} that repeat`} items={items} tone={tone} />
            </div>
          ))}
      </div>
    </Block>
  )
}
