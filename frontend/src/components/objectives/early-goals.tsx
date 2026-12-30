import { type HistorySeries, useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { DateText } from '@/components/shared/date-text'
import { GoLink, GoSign } from '@/components/shared/go'
import { Glyph } from '@/components/shared/glyph'
import { Block, Note } from '@/components/shared/layout'
import { TeamBadge } from '@/components/teams/team-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { ok } from '@/lib/query/api'
import { tipOn } from '@/lib/app/tips'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { earlyRows } from './early-rows'
import { FIRST } from './objective-data'

const GAMES = 5

/** The latest games that say who took the early goals, newest first. */
export const latestEarly = (matches: HistorySeries[], most = GAMES) =>
  matches
    .flatMap((m) => m.games.toReversed().map((g) => ({ ...g, match: m.key, opponent: m.opponent })))
    .filter((g) => g.early.length > 0)
    .slice(0, most)

/** The early goals of their last games: lit where they took it first. */
export function EarlyGoals() {
  const team = useRouteTeam() ?? ''
  const { window, side } = usePageSearch()
  const q = useHistory(team, { window, side })
  const matches = ok(q.data)?.matches
  const games = latestEarly(matches ?? [])
  return (
    <Block
      mark="herald"
      title="Which did they take, game by game?"
      lead={`A lit mark: they took it first. The latest ${GAMES} games with detail, newest first.`}
      sub="Only games with in-game detail. What happened, not a forecast."
    >
      {q.isPending ? (
        <Skeleton role="status" aria-label="Loading" className="h-40" />
      ) : !matches ? (
        <FailedNote res={q.data} />
      ) : games.length === 0 ? (
        <Note>No game in this window has in-game detail.</Note>
      ) : (
        <ul className="grid h-full grid-cols-2 gap-2 @lg:grid-cols-3 @3xl:grid-cols-5">
          {games.map((g) => (
            <Game key={`${g.match}${g.game_number}`} g={g} />
          ))}
        </ul>
      )}
    </Block>
  )
}

type GameProps = { g: ReturnType<typeof latestEarly>[number] }

function Game({ g }: GameProps) {
  const links = useLinks()
  const { name, options } = useTeamList()
  return (
    <li
      {...tipOn({
        title: name(g.opponent),
        sub: `Game ${g.game_number}, ${g.won ? 'won' : 'lost'}`,
        rows: earlyRows(g.early),
        strips: [
          {
            name: 'Their picks',
            icons: g.picks.map((c) => ({
              name: c,
              icon: <ChampionIcon name={c} bare />,
            })),
          },
        ],
      })}
      className="row-live relative grid grid-rows-[auto_auto_1fr_auto] justify-items-center gap-3 rounded-md bg-raised px-1 py-3"
    >
      <TeamBadge
        slug={g.opponent}
        tag={options.find((o) => o.slug === g.opponent)?.tag ?? g.opponent.slice(0, 3)}
        className="size-9"
      />
      <span className="text-center leading-5 font-semibold text-pretty">
        <GoLink go={links.match(g.match, g.game_number)} whole>
          {name(g.opponent)}
          <GoSign />
        </GoLink>
        <span className="block text-caption font-normal text-muted-foreground">
          <DateText date={g.date} />
        </span>
      </span>
      <ul className="flex flex-wrap content-center justify-center gap-2">
        {g.early.map((e) => (
          <li
            key={e.first}
            data-tone={TONE[e.first as GlyphName]}
            className={cn(
              'grid size-11 place-items-center rounded-md',
              e.happened ? 'bg-tone/20 text-tone' : 'bg-raised text-faint',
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
  )
}
