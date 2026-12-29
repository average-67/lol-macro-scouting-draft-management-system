import type { AccuracyRow, HabitsOut } from '@/api/generated'
import { gamesLine } from '@/lib/stats/tip'
import { championShare } from './champion-share'
import { BarList } from '../shared/bars'
import { Grid2, Block, Note, SubHead } from '../shared/layout'
import { IconShares } from '../shared/icon-shares'
import { Share } from '../shared/share'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { useLinks } from '@/hooks/use-links'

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
          hint: s.won.total > 0 ? `Won: ${gamesLine(s.won)}` : undefined,
          note: s.won.total > 0 && (
            <>
              won <Share share={s.won} compact unit="games" percent />
            </>
          ),
        }))}
      />
    </Block>
  )
}

type After = { when: 'win' | 'loss'; s: NonNullable<HabitsOut['after_win']> }

const afterItems = ({ when, s }: After, row?: AccuracyRow) => [
  {
    key: `${when} red`,
    name: `Red side after a ${when}`,
    label: 'Play red side',
    share: s.red,
    ref: s.league_red ?? undefined,
    test: { row: when === 'win' ? row : undefined },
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
  const row = useAccuracyRow('after_win_red')
  return (
    <Block
      mark="sword"
      title="Do they change sides in a series?"
      lead="Their next game after a win and after a loss."
      sub="Out of their games after a win or a loss in the same series."
    >
      <div id="after_win_red" className="scroll-mt-52" />
      {after.length === 0 ? (
        <Note>No series games after a win or loss in this window.</Note>
      ) : (
        <div className="grid gap-4">
          {after.map((a, i) => (
            <div key={a.when}>
              <SubHead>After a {a.when}</SubHead>
              <BarList unit="games" nameLine={i === 0} items={afterItems(a, row)} />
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
  const links = useLinks()
  const bans = h.champions
    .filter((c) => c.banned_against.count > 0)
    .sort((a, b) => b.banned_against.count - a.banned_against.count)
    .slice(0, 10)
  if (bans.length === 0) return null
  return (
    <Block
      mark="ban"
      title="What do their opponents ban against them?"
      lead="Most banned first."
      sub="Games an opponent banned it against them, out of all their games against anyone."
    >
      <IconShares
        label="Bans aimed at them"
        fill="bg-chart-2"
        items={bans.map((c) =>
          championShare({
            champion: c.champion,
            share: c.banned_against,
            how: 'banned_against',
            link: links.champion(c.champion),
          }),
        )}
      />
    </Block>
  )
}
