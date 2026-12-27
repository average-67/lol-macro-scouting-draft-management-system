import type { Board } from '@/api/generated'
import type { Game, Roles } from '@/lib/draft/series'
import { KIND, ROLES, teamAt } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { ChampionIcon } from '../shared/champion-icon'
import { LINE, TEXT, TOP } from './sides'

export function SideColumn({
  game,
  side,
  name,
  us,
  next,
  board,
  roles,
  gameNo,
}: {
  game: Game
  side: 'blue' | 'red'
  name: (s: string) => string
  us: string
  next: number
  board?: Board
  roles: Roles
  gameNo: number
}) {
  const slug = game[side]
  const seqs = (kind: 'ban' | 'pick') =>
    Array.from({ length: 20 }, (_, i) => i + 1).filter(
      (s) => KIND(s) === kind && teamAt(game, s) === slug,
    )
  const acting = next <= 20 && teamAt(game, next) === slug
  const lineup = board?.lineups[slug]
  return (
    <div
      data-border="full"
      className={cn(
        'min-w-0 rounded-lg border border-t-2 border-border bg-card shadow-1 p-3',
        TOP[side],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={cn('truncate font-semibold', TEXT[side])}>{name(slug)}</div>
          <div className="text-caption text-faint">
            {side === 'blue' ? 'Blue' : 'Red'} side{slug === us ? ', us' : ''}
            {slug === game.first_pick ? ', first pick' : ''}
          </div>
        </div>
        {acting && (
          <span
            className={cn(
              'shrink-0 rounded-[4px] border px-1.5 py-0.5 text-caption font-medium',
              LINE[side],
              TEXT[side],
            )}
          >
            {KIND(next) === 'ban' ? 'Banning' : 'Picking'}
          </span>
        )}
      </div>
      <div role="group" className="mt-3 flex flex-wrap gap-1" aria-label="Bans">
        {seqs('ban').map((seq, i) => {
          const a = game.actions[seq - 1]
          return (
            <span
              key={seq}
              data-tip={`Ban, step ${seq}${a ? `: ${a.champion ?? 'missed ban'}` : ''}`}
              className={cn(
                'relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-background',
                i === 2 && 'lg:mr-1.5',
                seq === next && 'ring-2 ring-brand',
              )}
            >
              {a?.champion ? (
                <ChampionIcon name={a.champion} size={36} banned className="rounded-md" />
              ) : (
                <>
                  <span className="font-mono text-caption text-faint">{a ? '–' : seq}</span>
                  {!a && (
                    <span aria-hidden className="absolute h-px w-[140%] rotate-45 bg-border" />
                  )}
                </>
              )}
            </span>
          )
        })}
      </div>
      <ul className="mt-3 space-y-1.5">
        {seqs('pick').map((seq) => {
          const a = game.actions[seq - 1]
          const role = a?.champion ? roles[`${gameNo}|${a.champion}`] : undefined
          const who = role && lineup ? (lineup as Record<string, string>)[role] : undefined
          return (
            <li
              key={seq}
              data-tip={`Step ${seq}`}
              className={cn(
                'flex items-center gap-2.5 rounded-md border bg-background p-1',
                a?.champion ? LINE[side] : 'border-transparent',
                seq === next && 'ring-2 ring-brand',
              )}
            >
              {a?.champion ? (
                <ChampionIcon name={a.champion} size={48} className="rounded-md" />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-md border border-dashed border-border font-mono text-label text-faint">
                  {seq}
                </span>
              )}
              <span className="min-w-0">
                <span
                  className={cn('block truncate', a?.champion ? 'font-semibold' : 'text-faint')}
                >
                  {a?.champion ?? (seq === next ? 'Next pick' : 'Pick')}
                </span>
                {a?.champion && (role || who) && (
                  <span className="block truncate text-caption text-muted-foreground">
                    {[role && ROLES[role], who].filter(Boolean).join(', ')}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
