import type { ChampionCount, HabitsOut, Rate } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { BarList } from '../shared/bars'
import { Grid2, Block } from '../shared/layout'
import { RateText } from '../shared/rate'
import { Section } from '../shared/section'

const pct = (r: Rate) => (r.n ? (100 * r.x) / r.n : undefined)
const HELD = {
  new: 'new this window',
  held: 'held from before',
  faded: 'faded from before',
} as const

/** Small word beside a champion: did the habit hold against the team's previous window? */
export function Held({ c }: { c: Pick<ChampionCount, 'held' | 'previous'> }) {
  if (!c.held) return null
  const prev = c.previous && c.previous.n > 0 ? ` (before: ${c.previous.x}/${c.previous.n})` : ''
  return (
    <span
      className="text-caption text-faint"
      title={`${HELD[c.held as keyof typeof HELD] ?? c.held}${prev}`}
    >
      {HELD[c.held as keyof typeof HELD] ?? c.held}
    </span>
  )
}

const sideRow = (label: string, s: HabitsOut['after_win']) =>
  s
    ? {
        key: label,
        label,
        red: s.red,
        first: s.first_pick,
        leagueRed: pct(s.league_red),
        leagueFirst: pct(s.league_first_pick),
      }
    : null

function StartsBlock({ h }: { h: HabitsOut }) {
  return (
    <Block
      title="Which start do they take?"
      sub="Share of their games; the tick is the league's share"
    >
      <BarList
        items={h.starts.map((s) => ({
          key: `${s.side}${s.first_pick}`,
          label: `${s.side === 'blue' ? 'Blue' : 'Red'}, ${s.first_pick ? 'first pick' : 'second pick'}`,
          rate: s.rate,
          ref: pct(s.league),
          sub: s.won.n > 0 && (
            <span className="block text-caption text-faint">
              won <RateText rate={s.won} compact />
            </span>
          ),
        }))}
      />
    </Block>
  )
}

function SwitchBlock({ after }: { after: NonNullable<ReturnType<typeof sideRow>>[] }) {
  return (
    <Block
      title="Do they change sides in a series?"
      sub="Out of their games after a win or a loss in the same series; the tick is the league"
    >
      {after.length === 0 ? (
        <p className="text-muted-foreground">No series games after a win or loss in this window.</p>
      ) : (
        <div className="space-y-4">
          {after.map((a) => (
            <div key={a.key}>
              <div className="mb-1.5 font-medium">{a.label}</div>
              <BarList
                items={[
                  { key: 'red', label: 'Play red side', rate: a.red, ref: a.leagueRed },
                  { key: 'first', label: 'Pick first', rate: a.first, ref: a.leagueFirst },
                ]}
              />
            </div>
          ))}
        </div>
      )}
    </Block>
  )
}

/** How they open: side and pick order, and what they do after a win or a loss. */
export function HabitsExtra({ h }: { h: HabitsOut }) {
  const after = [sideRow('After a win', h.after_win), sideRow('After a loss', h.after_loss)].filter(
    (x) => x !== null,
  )
  return (
    <Section
      title="How they open"
      sub="Side and pick order they start with, and what they do after winning or losing the game before"
    >
      <Grid2>
        <StartsBlock h={h} />
        <SwitchBlock after={after} />
      </Grid2>
    </Section>
  )
}

/** The bans their opponents aimed at them, from the team's own games. */
export function TargetBans({ h }: { h: HabitsOut }) {
  const bans = h.champions
    .filter((c) => c.banned_against.x > 0)
    .sort((a, b) => b.banned_against.x - a.banned_against.x)
    .slice(0, 5)
  if (bans.length === 0) return null
  return (
    <Section
      title="What do their opponents ban against them?"
      sub="Games an opponent banned it against them, out of all their games"
    >
      <Block title="Bans aimed at them">
        <BarList
          items={bans.map((c) => ({
            key: c.champion,
            label: c.champion,
            icon: <ChampionIcon name={c.champion} size={22} banned />,
            rate: c.banned_against,
          }))}
          tone="chart-3"
        />
        <p className="mt-3 text-label text-faint">From their past games, against every opponent.</p>
      </Block>
    </Section>
  )
}
