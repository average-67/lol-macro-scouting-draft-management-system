import type { HabitsOut } from '@/api/generated'
import { gamesLine } from '@/lib/stats/tip'
import { IconTiles } from './icon-tiles'
import { BarList } from '../shared/bars'
import { Grid2, Block } from '../shared/layout'
import { Holds } from '../shared/holds'
import { Share } from '../shared/share'

const START = (s: HabitsOut['starts'][number]) =>
  `${s.side === 'blue' ? 'Blue' : 'Red'}, ${s.first_pick ? 'first pick' : 'second pick'}`

function StartsBlock({ h }: { h: HabitsOut }) {
  return (
    <Block
      mark="sword"
      title="Which start do they take?"
      lead="Bar past the line: more often than the league."
      sub="Side and pick order at the start of each game, out of all their games."
    >
      <BarList
        unit="games"
        items={h.starts.map((s) => ({
          key: START(s),
          label: START(s),
          share: s.rate,
          ref: s.league,
          hint: s.won.total > 0 ? `Won ${gamesLine(s.won)}` : undefined,
          note: s.won.total > 0 && (
            <span className="block text-caption text-muted-foreground">
              won <Share share={s.won} compact unit="games" percent />
            </span>
          ),
        }))}
      />
    </Block>
  )
}

type After = { when: 'win' | 'loss'; s: NonNullable<HabitsOut['after_win']> }

const afterItems = ({ when, s }: After) => [
  {
    key: `${when} red`,
    name: `Red side after a ${when}`,
    label: 'Play red side',
    share: s.red,
    ref: s.league_red ?? undefined,
    note: when === 'win' && <Holds kind="after_win_red" />,
  },
  {
    key: `${when} first`,
    name: `First pick after a ${when}`,
    label: 'Pick first',
    share: s.first_pick,
    ref: s.league_first_pick ?? undefined,
  },
]

function SwitchBlock({ after }: { after: After[] }) {
  return (
    <Block
      mark="sword"
      title="Do they change sides in a series?"
      lead="Their next game after a win and after a loss."
      sub="Out of their games after a win or a loss in the same series."
    >
      <div id="after_win_red" className="scroll-mt-52" />
      {after.length === 0 ? (
        <p className="text-muted-foreground">No series games after a win or loss in this window.</p>
      ) : (
        <div className="grid gap-4">
          {after.map((a) => (
            <div key={a.when}>
              <h3 className="text-label font-medium text-muted-foreground">After a {a.when}</h3>
              <BarList unit="games" items={afterItems(a)} />
            </div>
          ))}
        </div>
      )}
    </Block>
  )
}

/** How they open: side and pick order, and what they do after a win or a loss. */
export function HabitsExtra({ h }: { h: HabitsOut }) {
  const after = [
    { when: 'win' as const, s: h.after_win },
    { when: 'loss' as const, s: h.after_loss },
  ].flatMap(({ when, s }) => (s ? [{ when, s }] : []))
  return (
    <Grid2>
      <StartsBlock h={h} />
      <SwitchBlock after={after} />
    </Grid2>
  )
}

/** The bans their opponents aimed at them, from the team's own games. */
export function TargetBans({ h }: { h: HabitsOut }) {
  const bans = h.champions
    .filter((c) => c.banned_against.count > 0)
    .sort((a, b) => b.banned_against.count - a.banned_against.count)
    .slice(0, 10)
  if (bans.length === 0) return null
  return (
    <Block
      mark="ban"
      title="What do their opponents ban against them?"
      lead="Click a champion to follow it."
      sub="Games an opponent banned it against them, out of all their games against anyone."
    >
      <IconTiles
        label="Bans aimed at them"
        tone="bg-chart-2"
        items={bans.map((c) => ({
          champion: c.champion,
          share: c.banned_against,
          how: 'banned_against',
        }))}
      />
    </Block>
  )
}
