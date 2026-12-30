import type { HabitsOut } from '@/api/generated'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { shareRow } from '@/lib/draft/share-row'
import { BarList } from '../shared/bars'
import { Block, Note, Part } from '../shared/layout'
import type { TestedCall } from '../shared/holds-up'

const START = (s: HabitsOut['starts'][number]) =>
  `${s.side === 'blue' ? 'Blue' : 'Red'}, ${s.first_pick ? 'first pick' : 'second pick'}`

/** Side and pick order at the start of their games. */
export function StartsBlock({ h }: { h: HabitsOut }) {
  return (
    <Block
      mark="nexus"
      title="Which start do they take?"
      lead="Bar past the line: more often than the league. Dark part: games they lost."
      sub="Side and pick order at the start of each game, out of all their games."
    >
      <BarList
        unit="games"
        items={h.starts.map((s) => ({
          key: START(s),
          label: START(s),
          share: s.rate,
          ref: s.league,
          won: s.won,
          rows: s.won.total > 0 ? [shareRow('Won', s.won)] : undefined,
        }))}
      />
    </Block>
  )
}

type After = { when: 'win' | 'loss'; s: NonNullable<HabitsOut['after_win']> }

const afterItems = ({ when, s }: After, tested?: TestedCall) => [
  {
    key: `${when} red`,
    name: `Red side after a ${when}`,
    label: 'Play red side',
    share: s.red,
    ref: s.league_red ?? undefined,
    test: when === 'win' ? { row: tested } : undefined,
  },
  {
    key: `${when} first`,
    name: `First pick after a ${when}`,
    label: 'Pick first',
    share: s.first_pick,
    ref: s.league_first_pick ?? undefined,
  },
]

/** Side and pick order in the game after a win, and after a loss. */
export function SwitchBlock({ h }: { h: HabitsOut }) {
  const tested = useAccuracyRow('after_win_red')
  const after = [
    { when: 'win' as const, s: h.after_win },
    { when: 'loss' as const, s: h.after_loss },
  ].flatMap(({ when, s }) => (s ? [{ when, s }] : []))
  return (
    <Block
      mark="nexus"
      title="Do they change sides in a series?"
      lead="Their next game after a win and after a loss."
      sub="Out of their games after a win or a loss in the same series."
    >
      <div className="grid gap-4">
        {after.length === 0 && <Note>No second game of a series in these games.</Note>}
        {after.map((a) => (
          <Part key={a.when} title={`After a ${a.when}`}>
            <BarList unit="games" items={afterItems(a, tested)} />
          </Part>
        ))}
      </div>
    </Block>
  )
}
