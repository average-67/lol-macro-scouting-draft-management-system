import type { ReactNode } from 'react'
import type { ComfortLeft, Role } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Glyph } from '@/components/shared/glyph'
import type { Game, Roles, Side } from '@/lib/draft/series'
import { callOf, openComfort, ROLES, SEATS, seatsOf } from '@/lib/draft/series'
import { tipOn } from '@/lib/app/tips'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { championStrip } from './champion-strip'
import { BANNER, FILL, RING, TEXT } from './sides'

const MORE = 4 // comfort picks beside the first one

/** What the side to move is about to take, and the seat it goes to. */
export type Turn = {
  kind: 'ban' | 'pick'
  seq: number
  champion?: string
  role?: Role
}

type SeatProps = {
  role: Role
  side: Side
  player?: string
  /** locked in */
  taken?: { champion: string; seq: number }
  /** its turn: the champion that is chosen so far */
  now?: { champion?: string }
  call?: string
  comfort: string[]
  onChoose?: (champion: string) => void
}

type PortraitProps = Pick<SeatProps, 'role' | 'side' | 'taken' | 'now'> & {
  likely?: string
}

function Portrait({ role, side, taken, now, likely }: PortraitProps) {
  const champion = taken?.champion ?? now?.champion ?? likely
  const sure = !!taken || !!now?.champion
  return (
    <span
      className={cn(
        'relative grid size-10 shrink-0 place-items-center rounded-full border-2 bg-black/50 lg:size-16',
        taken ? RING[side] : now ? 'turn-ring border-transparent' : 'border-dashed border-white/25',
      )}
    >
      {champion ? (
        <ChampionIcon
          key={champion}
          name={champion}
          className={cn(
            '!size-full rounded-full transition-[filter,opacity] duration-500',
            !sure && 'opacity-55 grayscale',
          )}
        />
      ) : (
        <Glyph name={role} className="size-5 text-faint lg:size-7" />
      )}
      {taken && (
        <span
          key={`lock ${taken.champion}`}
          aria-hidden
          className={cn('lock-flash absolute inset-0 rounded-full', FILL[side])}
        />
      )}
    </span>
  )
}

type ComfortProps = {
  champion: string
  tip: TipData
  onChoose?: (champion: string) => void
  className: string
  children: ReactNode
}

function Comfort({ champion, tip, onChoose, className, children }: ComfortProps) {
  if (!onChoose)
    return (
      <span {...tipOn<HTMLSpanElement>(tip)} className={className}>
        {children}
      </span>
    )
  return (
    <button
      type="button"
      aria-label={`Choose ${champion}`}
      {...tipOn<HTMLButtonElement>(tip)}
      onClick={() => onChoose(champion)}
      className={cn('press focus-visible:outline-2 focus-visible:outline-ring', className)}
    >
      {children}
    </button>
  )
}

const about = (champion: string, sub: string) => ({
  title: champion,
  sub,
  picture: <ChampionIcon name={champion} size={36} bare />,
})

const locked = (taken: SeatProps['taken']) =>
  taken && {
    ...tipOn<HTMLLIElement>(about(taken.champion, `Picked at step ${taken.seq}`)),
    tabIndex: 0,
  }

function Seat({ role, side, player, taken, now, call, comfort, onChoose }: SeatProps) {
  const red = side === 'red'
  const [likely, ...others] = comfort
  const champion = taken?.champion ?? now?.champion
  const tipOf = (c: string) => ({
    ...about(c, `Comfort pick of ${player}`),
    strips: [championStrip('Left', comfort)],
  })
  const face = <Portrait role={role} side={side} taken={taken} now={now} likely={likely} />
  return (
    <li
      data-seat={role}
      {...locked(taken)}
      className={cn(
        'relative flex min-h-14 items-center gap-2 px-2 lg:min-h-0 lg:flex-1 lg:px-4',
        red && 'flex-row-reverse text-right',
      )}
    >
      {now && (
        <span
          aria-hidden
          className={cn('seat-banner absolute inset-y-1 -z-1 lg:inset-y-2', BANNER[side])}
        />
      )}
      {!champion && likely ? (
        <Comfort
          champion={likely}
          tip={tipOf(likely)}
          onChoose={onChoose}
          className="rounded-full p-px lg:p-0"
        >
          {face}
        </Comfort>
      ) : (
        face
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-2 text-label font-semibold lg:text-section',
            !champion && !now && 'text-foreground/95',
          )}
        >
          {champion ?? player ?? ROLES[role]}
        </span>
        <span
          className={cn(
            'flex items-center gap-1.5 text-caption text-muted-foreground',
            red && 'flex-row-reverse',
          )}
        >
          <Glyph name={role} className="size-3 shrink-0" />
          <span className="truncate">{champion && player ? player : ROLES[role]}</span>
        </span>
      </span>
      {call && (taken || now) ? (
        <span
          className={cn(
            'font-heading font-bold tabular-nums max-lg:hidden',
            now ? 'text-2xl text-foreground' : cn('text-label', TEXT[side]),
          )}
        >
          {call}
        </span>
      ) : (
        <span className="hidden shrink-0 gap-1 lg:grid xl:grid-cols-2">
          {others.slice(0, MORE).map((c, i) => (
            <Comfort
              key={c}
              champion={c}
              tip={tipOf(c)}
              onChoose={onChoose}
              className={cn('rounded-sm', i > 1 && 'max-xl:hidden')}
            >
              <ChampionIcon name={c} size={24} className="block" />
            </Comfort>
          ))}
        </span>
      )}
    </li>
  )
}

type SeatsProps = {
  game: Game
  gameNo: number
  side: Side
  team: string
  roles: Roles
  lineup?: Partial<Record<Role, string>>
  comfort?: ComfortLeft[]
  turn?: Turn
  onChoose?: (champion: string) => void
}

/** The five players of a side. An open seat shows in grey what its player likes most; an arrow marks the one that picks. */
export function Seats(props: SeatsProps) {
  const { game, gameNo, side, team, roles, lineup, comfort, turn, onChoose } = props
  const seats = seatsOf(game, game[side], gameNo, roles)
  return (
    <section aria-label={`${team}, ${side} side`} className="min-w-0">
      <ul aria-label="Picks" className="flex h-full flex-col">
        {SEATS.map((role) => {
          const taken = seats.get(role)
          const now = !taken && turn?.kind === 'pick' && turn.role === role ? turn : undefined
          const player = lineup?.[role]?.trim()
          const own = comfort?.find((c) => c.player.trim() === player)
          const seq = taken?.seq ?? now?.seq
          return (
            <Seat
              key={role}
              role={role}
              side={side}
              player={player}
              taken={taken}
              now={now}
              call={seq ? callOf(game, seq) : undefined}
              comfort={own ? openComfort(own) : []}
              onChoose={onChoose}
            />
          )
        })}
      </ul>
    </section>
  )
}
