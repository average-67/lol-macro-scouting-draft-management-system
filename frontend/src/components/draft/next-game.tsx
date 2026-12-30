import { tipOn } from '@/lib/app/tips'
import { ROLES } from '@/lib/draft/series'
import { useState } from 'react'
import type { Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Block, Part } from '@/components/shared/layout'
import { PlayerName } from '@/components/shared/names'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const LIKELIEST = 3

type NextGameProps = { l: Ledger; name: (s: string) => string }

/** Ten names per seat for the next game. A click bans a champion for both teams, and the three likeliest left stand out. */
export function NextGame({ l, name }: NextGameProps) {
  const [banned, setBanned] = useState<string[]>([])
  const teams = Object.entries(l.next_game.teams)
  const flip = (c: string) =>
    setBanned((b) => (b.includes(c) ? b.filter((x) => x !== c) : [...b, c]))
  return (
    <Block
      mark="sword"
      title={`What will they pick in game ${l.state.game_number}?`}
      test={<Holds kind="next_game_in_list" />}
      controls={
        banned.length > 0 && (
          <Button variant="outline" size="touch" onClick={() => setBanned([])}>
            Open all again
          </Button>
        )
      }
      lead="Press a champion to ban it. Framed: the three likeliest left."
      sub="The league's picks in the role and the player's own latest games, without the locked champions."
    >
      <div className="grid gap-8 @3xl:grid-cols-2">
        {teams.map(([team, seats]) => (
          <Part key={team} title={name(team)}>
            <ul className="divide-y divide-border border-y border-border">
              {seats.map((s) => {
                const left = s.champions.filter((c) => !banned.includes(c)).slice(0, LIKELIEST)
                return (
                  <li key={s.role} className="flex items-center gap-3 py-2 @max-md:flex-wrap">
                    <span className="w-22 shrink-0">
                      <span className="block font-medium break-words">
                        <PlayerName name={s.player} of={team} />
                      </span>
                      <span className="block text-caption text-muted-foreground">
                        {ROLES[s.role]}
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-1 @3xl:gap-0.5">
                      {s.champions.map((c) => {
                        const gone = banned.includes(c)
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={gone}
                            aria-label={`Ban ${c}`}
                            {...tipOn<HTMLButtonElement>(
                              gone
                                ? {
                                    title: c,
                                    sub: 'Banned',
                                    picture: <ChampionIcon name={c} size={36} banned bare />,
                                  }
                                : { title: c, quiet: true },
                            )}
                            onClick={() => flip(c)}
                            className={cn(
                              'press rounded-md p-0.5 hover:bg-foreground/15 focus-visible:outline-2 focus-visible:outline-ring',
                              left.includes(c) && 'ring-2 ring-brand',
                            )}
                          >
                            <ChampionIcon
                              name={c}
                              size={30}
                              banned={gone}
                              className={cn('block', gone && 'opacity-50')}
                            />
                          </button>
                        )
                      })}
                    </span>
                  </li>
                )
              })}
            </ul>
          </Part>
        ))}
      </div>
    </Block>
  )
}
