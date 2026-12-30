import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { TeamBadge } from '@/components/teams/team-badge'
import { tipOn } from '@/lib/app/tips'
import type { TipData } from '@/lib/stats/tip'
import { type Game, KIND, type Side, teamAt } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import type { Turn } from './seats'
import { TEXT } from './sides'

function banTip(seq: number, done?: { champion?: string | null }): TipData {
  if (!done) return `Ban, step ${seq}`
  if (!done.champion) return { title: 'No ban', sub: `Step ${seq}` }
  return {
    title: done.champion,
    sub: `Ban, step ${seq}`,
    picture: <ChampionIcon name={done.champion} size={36} banned bare />,
  }
}

type BansProps = { game: Game; slug: string; side: Side; turn?: Turn }

function Bans({ game, slug, side, turn }: BansProps) {
  const steps = Array.from({ length: 20 }, (_, i) => i + 1).filter(
    (s) => KIND(s) === 'ban' && teamAt(game, s) === slug,
  )
  return (
    <ul aria-label="Bans" className={cn('flex gap-1.5', side === 'red' && 'justify-end')}>
      {steps.map((seq, i) => {
        const done = game.actions[seq - 1]
        const now = turn?.seq === seq
        const champion = done ? done.champion : now ? turn.champion : undefined
        return (
          <li
            key={seq}
            {...tipOn<HTMLLIElement>(banTip(seq, done))}
            className={cn(
              'relative aspect-square w-full max-w-11 overflow-hidden rounded-md border border-white/15 bg-black/45',
              i === 2 && 'mr-3',
              now && 'turn-ring',
              now && champion && 'opacity-75',
            )}
          >
            {champion ? (
              <>
                <ChampionIcon
                  name={champion}
                  bare
                  className="!size-full rounded-none grayscale-[55%]"
                />
                <span aria-hidden className="ban-line absolute inset-0" />
              </>
            ) : (
              <span aria-hidden className="absolute inset-0 grid place-items-center text-faint">
                {done ? '—' : ''}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type TeamTopProps = {
  game: Game
  side: Side
  team: { name: string; tag: string }
  /** chance to win a game now, in percent */
  win?: number
  tested?: boolean
  turn?: Turn
}

/** One team over its seats: its name, its chance and its bans. */
export function TeamTop({ game, side, team, win, tested, turn }: TeamTopProps) {
  const slug = game[side]
  const red = side === 'red'
  return (
    <div className={cn('flex min-w-0 flex-col justify-between gap-3', red && 'text-right')}>
      <div className={cn('flex items-center gap-3', red && 'flex-row-reverse')}>
        <TeamBadge slug={slug} tag={team.tag} className="size-9 lg:size-12" />
        <div className="min-w-0 flex-1">
          <p className={cn('text-section font-semibold text-balance lg:text-xl', TEXT[side])}>
            {team.name}
          </p>
          <p className="truncate text-caption text-muted-foreground">
            {win !== undefined && <span className="lg:hidden">{win}% to win</span>}
            <span className={cn(win !== undefined && 'max-lg:hidden')}>
              {red ? 'Red' : 'Blue'}
              {slug === game.first_pick ? ', picks first' : ' side'}
            </span>
          </p>
        </div>
        {win !== undefined && (
          <div className="text-caption text-muted-foreground max-lg:hidden">
            <strong className="block text-xl leading-6 text-foreground tabular-nums">{win}%</strong>
            <span className="whitespace-nowrap">to win {tested && <Holds kind="win_draft" />}</span>
          </div>
        )}
      </div>
      <Bans game={game} slug={slug} side={side} turn={turn?.kind === 'ban' ? turn : undefined} />
    </div>
  )
}
