import { FIRST } from '@/components/objectives/objective-data'
import { Glyph } from '@/components/shared/pictures/glyph'
import { Note } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { TeamBadge } from '@/components/teams/team-badge'
import { useGame } from '@/hooks/data/use-one-game'
import { useTeamList } from '@/hooks/data/use-teams'
import { useTheirMatch } from '@/hooks/data/use-their-match'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'
import { GoldLine } from './gold-line'
import type { MatchPartProps } from './part'

export function Timeline({ s, game, team }: MatchPartProps) {
  const { name, options } = useTeamList()
  const theirs = useTheirMatch(s, team)
  const other = theirs.s?.games.find((g) => g.game_number === game.game_number)
  const { one } = useGame(team, s.key, game.game_number)
  if (game.early.length === 0) return <Note>The objectives of this game are not in the data.</Note>
  return (
    <div className="grid gap-6">
      {one && one.takes.length > 0 && (
        <GoldLine one={one} names={{ team: name(team), opponent: name(s.opponent) }} />
      )}
      <ul className="grid gap-2 @lg:grid-cols-3">
        {game.early.map(({ first, happened }) => {
          const mark = (first in TONE ? first : 'turret') as GlyphName
          const theyTook = other?.early.some((e) => e.first === first && e.happened)
          const taker = happened ? team : theyTook ? s.opponent : undefined
          return (
            <li
              key={first}
              data-tone={TONE[mark]}
              className="flex items-center gap-3 rounded-md bg-raised p-3"
            >
              <span
                className={cn(
                  'grid size-11 shrink-0 place-items-center rounded-md',
                  happened ? 'bg-tone/20 text-tone' : 'text-faint',
                )}
              >
                <Glyph name={mark} className="size-[27px]" />
              </span>
              <span className="min-w-0">
                <span className="block text-label text-muted-foreground">First {FIRST[first]}</span>
                <span className="flex items-center gap-2 font-medium">
                  {taker ? (
                    <>
                      <TeamBadge
                        slug={taker}
                        tag={options.find((o) => o.slug === taker)?.tag ?? taker.slice(0, 3)}
                        className="size-5"
                      />
                      <TeamName slug={taker} />
                    </>
                  ) : other ? (
                    'Neither team'
                  ) : (
                    `Not ${name(team)}`
                  )}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
