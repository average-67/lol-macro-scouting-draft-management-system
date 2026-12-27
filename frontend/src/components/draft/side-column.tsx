import type { ComfortLeft, Role } from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { TeamBadge } from '@/components/teams/team-badge'
import type { Game, Roles, Side } from '@/lib/draft/series'
import { KIND, openComfort, ROLES, SEATS, seatsOf, teamAt } from '@/lib/draft/series'
import { tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { FILL, TEXT, TOP } from './sides'

const SHOWN = 5 // comfort picks in an empty seat

/** What the side to move is about to take. */
export type Turn = { kind: 'ban' | 'pick'; seq: number; champion?: string; role?: Role }

type BansProps = { game: Game; slug: string; side: Side; turn?: Turn }

function Bans({ game, slug, side, turn }: BansProps) {
  const steps = Array.from({ length: 20 }, (_, i) => i + 1).filter(
    (s) => KIND(s) === 'ban' && teamAt(game, s) === slug,
  )
  return (
    <ul aria-label="Bans" className={cn('flex gap-1', side === 'red' && 'justify-end')}>
      {steps.map((seq, i) => {
        const done = game.actions[seq - 1]
        const now = turn?.seq === seq
        const champion = done ? done.champion : now ? turn.champion : undefined
        return (
          <li
            key={seq}
            data-tip={`Ban, step ${seq}${done ? `: ${done.champion ?? 'none'}` : ''}`}
            className={cn(
              'relative aspect-square w-full max-w-10 overflow-hidden rounded-md bg-background',
              i === 2 && 'mr-2',
              now && 'ring-2 ring-brand',
              now && champion && 'opacity-70',
            )}
          >
            {champion ? (
              <ChampionIcon name={champion} banned className="!size-full rounded-none" />
            ) : (
              <span aria-hidden className="absolute inset-0 grid place-items-center text-faint">
                {done ? '–' : ''}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type SeatProps = {
  role: Role
  side: Side
  player?: string
  champion?: string
  seq?: number
  /** the champion is chosen, not locked in yet */
  trying?: boolean
  open?: boolean
  comfort?: ComfortLeft
  onChoose?: (champion: string) => void
}

function Seat({ role, side, player, champion, seq, trying, open, comfort, onChoose }: SeatProps) {
  const red = side === 'red'
  const free = comfort ? openComfort(comfort) : []
  return (
    <li
      data-seat={role}
      data-tip={champion && seq ? `${champion}, picked at step ${seq}` : undefined}
      className={cn(
        'relative flex h-12 items-end overflow-hidden rounded-md bg-background px-2 py-1 lg:h-auto lg:p-2 lg:min-h-[84px] lg:flex-1',
        red && 'justify-end text-right',
        trying ? 'ring-2 ring-brand' : open && 'ring-1 ring-brand/50',
      )}
    >
      {champion && (
        <>
          <LoadingArt
            key={champion}
            name={champion}
            className={cn(
              'absolute inset-0 size-full object-cover object-[50%_14%] transition-[filter,opacity] duration-500',
              trying && 'opacity-60 grayscale-[60%]',
            )}
          />
          <span
            aria-hidden
            className={cn(
              'absolute inset-0 from-black/85 via-black/35 to-transparent',
              red ? 'bg-linear-to-l' : 'bg-linear-to-r',
            )}
          />
          {!trying && (
            <span aria-hidden className={cn('lock-flash absolute inset-0', FILL[side])} />
          )}
        </>
      )}
      <span className={cn('relative min-w-0 flex-1', champion && 'text-white')}>
        {champion && (
          <span className="block truncate font-semibold lg:text-section">{champion}</span>
        )}
        <span
          className={cn(
            'block truncate text-label',
            champion ? 'opacity-85' : 'text-muted-foreground',
          )}
        >
          {ROLES[role]}
          {player && (
            <span className={cn(!champion && 'font-medium text-foreground')}> {player}</span>
          )}
        </span>
        {!champion && free.length > 0 && (
          <span className={cn('mt-1.5 hidden gap-1 lg:flex', red && 'justify-end')}>
            {free.slice(0, SHOWN).map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Choose ${c}`}
                disabled={!onChoose}
                data-tip={tip(
                  c,
                  `Comfort pick of ${player}`,
                  `${free.length} left: ${free.join(', ')}`,
                )}
                onClick={() => onChoose?.(c)}
                className="rounded-sm hover:outline-2 hover:outline-brand focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChampionIcon name={c} size={28} />
              </button>
            ))}
          </span>
        )}
      </span>
    </li>
  )
}

type SideColumnProps = {
  game: Game
  gameNo: number
  side: Side
  team: { name: string; tag: string }
  roles: Roles
  lineup?: Partial<Record<Role, string>>
  comfort?: ComfortLeft[]
  turn?: Turn
  onChoose?: (champion: string) => void
}

/** One side of the room: its bans on top, then a seat for each player. */
export function SideColumn({
  game,
  gameNo,
  side,
  team,
  roles,
  lineup,
  comfort,
  turn,
  onChoose,
}: SideColumnProps) {
  const slug = game[side]
  const seats = seatsOf(game, slug, gameNo, roles)
  const red = side === 'red'
  return (
    <section
      aria-label={`${team.name}, ${side} side`}
      className={cn('flex min-w-0 flex-col gap-2.5 border-t-4 p-3', TOP[side])}
    >
      <div className={cn('flex items-center gap-2.5', red && 'flex-row-reverse text-right')}>
        <TeamBadge slug={slug} tag={team.tag} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-section font-semibold', TEXT[side])}>{team.name}</p>
          <p className="truncate text-caption text-muted-foreground">
            {red ? 'Red' : 'Blue'}
            <span className="max-sm:hidden"> side</span>
            {slug === game.first_pick && ', picks first'}
          </p>
        </div>
      </div>
      <Bans game={game} slug={slug} side={side} turn={turn?.kind === 'ban' ? turn : undefined} />
      <ul aria-label="Picks" className="flex flex-1 flex-col gap-1.5">
        {SEATS.map((role) => {
          const taken = seats.get(role)
          const trying = !taken && turn?.kind === 'pick' && turn.role === role && turn.champion
          const player = lineup?.[role]?.trim()
          return (
            <Seat
              key={role}
              role={role}
              side={side}
              player={player}
              champion={taken?.champion ?? (trying || undefined)}
              seq={taken?.seq}
              trying={!!trying}
              open={!taken && turn?.kind === 'pick'}
              comfort={comfort?.find((c) => c.player.trim() === player)}
              onChoose={onChoose}
            />
          )
        })}
      </ul>
    </section>
  )
}
