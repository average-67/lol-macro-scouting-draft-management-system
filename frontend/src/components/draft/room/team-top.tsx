import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { Holds } from '@/components/shared/cards/holds'
import { TeamBadge } from '@/components/teams/team-badge'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { type Game, KIND, type Side, teamAt } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import type { Turn } from './seats'
import { PANEL, TEXT } from './sides'

function banTip(seq: number, done?: { champion?: string | null }): TipData {
  if (!done) return `Ban, step ${seq}`
  if (!done.champion) return { title: 'No ban', sub: `Step ${seq}` }
  return { title: done.champion, sub: `Ban, step ${seq}` }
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
            {...tipOn(banTip(seq, done))}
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
  win?: number
  tested?: boolean
  turn?: Turn
}

export function TeamTop({ game, side, team, win, tested, turn }: TeamTopProps) {
  const slug = game[side]
  const red = side === 'red'
  return (
    <div
      data-turn={!!turn || undefined}
      className={cn('relative flex min-w-0 flex-col justify-between gap-3', red && 'text-right')}
    >
      <span
        aria-hidden
        className={cn(
          'absolute -inset-1.5 -z-1 rounded-lg border transition-opacity duration-300 xl:-inset-3',
          PANEL[side],
          !turn && 'opacity-0',
        )}
      />
      <div className={cn('flex items-center gap-3', red && 'flex-row-reverse')}>
        <TeamBadge slug={slug} tag={team.tag} className="size-9 xl:size-12" />
        <div className="min-w-0 flex-1">
          <p className={cn('text-section font-semibold text-balance xl:text-lg', TEXT[side])}>
            {team.name}
          </p>
          <p className="truncate text-caption text-muted-foreground">
            {win !== undefined && <span className="xl:hidden">{win}% to win</span>}
            <span className={cn(win !== undefined && 'max-xl:hidden')}>
              {red ? 'Red' : 'Blue'}
              {slug === game.first_pick ? ', picks first' : ' side'}
            </span>
          </p>
        </div>
        <div className="w-17 text-caption text-muted-foreground max-xl:hidden">
          {win !== undefined && (
            <>
              <strong className="block text-kpi-sm text-foreground tabular-nums">{win}%</strong>
              <span className="whitespace-nowrap">
                to win {tested && <Holds kind="win_draft" />}
              </span>
            </>
          )}
        </div>
      </div>
      <Bans game={game} slug={slug} side={side} turn={turn?.kind === 'ban' ? turn : undefined} />
    </div>
  )
}
