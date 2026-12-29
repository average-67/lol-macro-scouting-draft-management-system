import { type HistorySeries, useHistory } from '@/api/generated'
import { Glyph } from '@/components/shared/glyph'
import { Block } from '@/components/shared/layout'
import { TeamBadge } from '@/components/teams/team-badge'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { ok } from '@/lib/query/api'
import { tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { FIRST } from './objective-data'

const GAMES = 5

/** The latest games that say who took the early goals, newest first. */
export const latestEarly = (matches: HistorySeries[], most = GAMES) =>
  matches
    .flatMap((m) => m.games.toReversed().map((g) => ({ ...g, opponent: m.opponent })))
    .filter((g) => g.early.length > 0)
    .slice(0, most)

/** The early goals of their last games: lit where they took it first. */
export function EarlyGoals() {
  const team = useRouteTeam() ?? ''
  const { window, side } = usePageSearch()
  const { name, options } = useTeamList()
  const games = latestEarly(ok(useHistory(team, { window, side }).data)?.matches ?? [])
  if (games.length === 0) return null
  return (
    <Block
      mark="herald"
      title="Which did they take, game by game?"
      lead={`Lit: they took it first. The latest ${games.length} games, newest on the left.`}
      sub="Only games with in-game detail. What happened, not a forecast."
    >
      <ul className="grid h-full auto-cols-fr grid-flow-col gap-2">
        {games.map((g) => (
          <li
            key={`${g.date}${g.opponent}${g.game_number}`}
            data-tip={tip(
              `Game ${g.game_number} against ${name(g.opponent)}, ${g.won ? 'won' : 'lost'}`,
              ...g.early.map(
                (e) => `First ${FIRST[e.first]}: ${e.happened ? 'theirs' : 'not theirs'}`,
              ),
            )}
            className={cn(
              'row-live grid grid-rows-[auto_1fr_auto] justify-items-center gap-3 rounded-md bg-raised px-1 py-3',
            )}
          >
            <TeamBadge
              slug={g.opponent}
              tag={options.find((o) => o.slug === g.opponent)?.tag ?? g.opponent.slice(0, 3)}
              className="size-9"
            />
            <ul className="flex flex-wrap content-center justify-center gap-2">
              {g.early.map((e) => (
                <li
                  key={e.first}
                  data-tone={TONE[e.first as GlyphName]}
                  className={cn(
                    'grid size-11 place-items-center rounded-md',
                    e.happened ? 'bg-tone/20 text-tone' : 'bg-raised text-foreground/25',
                  )}
                >
                  <Glyph name={e.first as GlyphName} className="size-[27px]" />
                  <span className="sr-only">
                    {capitalise(FIRST[e.first])}: {e.happened ? 'theirs' : 'not theirs'}
                  </span>
                </li>
              ))}
            </ul>
            <span
              className={cn(
                'text-center font-label font-bold',
                g.won ? 'text-positive' : 'text-negative',
              )}
            >
              {g.won ? 'Won' : 'Lost'}
              <span className="xn block font-sans font-normal text-muted-foreground">
                Game {g.game_number}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Block>
  )
}
