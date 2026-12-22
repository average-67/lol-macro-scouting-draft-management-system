import type { HabitsOut, Share as ShareValue } from '@/api/generated'
import { IconTiles } from './icon-tiles'
import { Waffle } from '../viz/waffle'
import { pct, xOfN } from '@/lib/stats/count'
import { Grid2, Block } from '../shared/layout'
import { Share } from '../shared/share'
import { Section } from '../shared/section'

const sideRow = (label: string, s: HabitsOut['after_win']) =>
  s
    ? {
        key: label,
        label,
        red: s.red,
        first: s.first_pick,
        leagueRed: s.league_red,
        leagueFirst: s.league_first_pick,
      }
    : null

/** The league's share under a waffle, as one plain line with its x of n. */
function LeagueLine({ share }: { share?: ShareValue }) {
  if (!share || share.total === 0) return null
  return (
    <span className="block text-caption text-faint">
      League {Math.round(pct(share))}% ({xOfN(share)})
    </span>
  )
}

function StartsBlock({ h }: { h: HabitsOut }) {
  return (
    <Block
      title="Which start do they take?"
      sub="One square per game of theirs; filled squares took this start"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {h.starts.map((s) => (
          <div key={`${s.side}${s.first_pick}`} className="grid gap-1">
            <Waffle
              share={s.rate}
              label={`${s.side === 'blue' ? 'Blue' : 'Red'}, ${s.first_pick ? 'first pick' : 'second pick'}`}
            />
            <LeagueLine share={s.league} />
            {s.won.total > 0 && (
              <span className="text-caption text-faint">
                won <Share share={s.won} compact unit="games" percent />
              </span>
            )}
          </div>
        ))}
      </div>
    </Block>
  )
}

function SwitchBlock({ after }: { after: NonNullable<ReturnType<typeof sideRow>>[] }) {
  return (
    <Block
      title="Do they change sides in a series?"
      sub="Out of their games after a win or a loss in the same series; one square per game"
    >
      {after.length === 0 ? (
        <p className="text-muted-foreground">No series games after a win or loss in this window.</p>
      ) : (
        <div className="space-y-4">
          {after.map((a) => (
            <div key={a.key} className="grid gap-3">
              <div className="font-medium">{a.label}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1">
                  <Waffle share={a.red} label="Play red side" />
                  <LeagueLine share={a.leagueRed} />
                </div>
                <div className="grid gap-1">
                  <Waffle share={a.first} label="Pick first" />
                  <LeagueLine share={a.leagueFirst} />
                </div>
              </div>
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
    .filter((c) => c.banned_against.count > 0)
    .sort((a, b) => b.banned_against.count - a.banned_against.count)
    .slice(0, 5)
  if (bans.length === 0) return null
  return (
    <Section
      title="What do their opponents ban against them?"
      sub="Games an opponent banned it against them, out of all their games"
    >
      <Block title="Bans aimed at them">
        <IconTiles
          label="Bans aimed at them"
          tone="bg-chart-3"
          items={bans.map((c) => ({
            champion: c.champion,
            share: c.banned_against,
            verb: 'banned against them:',
          }))}
        />
        <p className="mt-3 text-label text-faint">From their past games, against every opponent.</p>
      </Block>
    </Section>
  )
}
