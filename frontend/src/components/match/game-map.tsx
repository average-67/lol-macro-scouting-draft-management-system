import { Castle, Eye, Route, Skull, Swords } from 'lucide-react'
import { type OneGameOut, type Seat, StepWho, TakeKind } from '@/api/generated'
import { TEXT } from '@/components/draft/room/sides'
import { FailedNote } from '@/components/errors/failed-note'
import { Face, KillLine } from '@/components/map/kill-feed'
import { MapPlayer } from '@/components/map/map-player'
import { PATHS, type ReplayEvent, type ReplayLayer, type TeamSide } from '@/components/map/replay'
import { Note } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import { ItemIcon } from '@/components/shared/pictures/item-icon'
import { TeamBadge } from '@/components/teams/team-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useGame } from '@/hooks/data/use-one-game'
import { useTeamList } from '@/hooks/data/use-teams'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'
import {
  deathsOf,
  DRAGON_TONE,
  goldText,
  killText,
  playerAt,
  sidesOf,
  TAKE_MARK,
  takeName,
  TALLY,
} from './game-facts'
import type { MatchPartProps } from './part'
import { ALL_KILLS, Ground, ReplayLegend } from './replay-layers'

const EDGE = { blue: 'border-rift-blue', red: 'border-rift-red' }

const LAYERS: ReplayLayer[] = [
  { key: 'kills', label: 'Kills', icon: <Swords className="size-4" /> },
  { key: 'wards', label: 'Wards', icon: <Eye className="size-4" /> },
  { key: 'objectives', label: 'Objectives', icon: <Castle className="size-4" /> },
  { key: PATHS, label: 'Paths', icon: <Route className="size-4" /> },
  { key: ALL_KILLS, label: 'All kills', icon: <Skull className="size-4" /> },
]

const rowOf = (who: StepWho) => (who === StepWho.team ? 0 : 1)

type Tag = (slug: string) => string

function eventsOf(one: OneGameOut, team: string, tag: Tag): ReplayEvent[] {
  const sides = sidesOf(one)
  const slug = { team, opponent: one.opponent }
  const face = (who: StepWho, name: string | null, size: number) => {
    const seat = one.seats.find((x) => x.who === who && x.name === name)
    return seat && <ChampionIcon key={seat.name} name={seat.champion} size={size} bare />
  }
  const kills = one.fights.map((k, i): ReplayEvent => {
    const other = k.who === StepWho.team ? StepWho.opponent : StepWho.team
    const killer = face(k.who, k.killer, 32)
    return {
      key: `kill${i}`,
      t: k.t,
      row: rowOf(k.who),
      layer: 'kills',
      name: killText(k),
      look: TEXT[sides[k.who]],
      mark: <Glyph name="sword" className="size-4" />,
      feed: (
        <KillLine
          killer={<Face look={EDGE[sides[k.who]]}>{killer}</Face>}
          assists={k.assists.length > 0 && k.assists.map((a) => face(k.who, a, 16))}
          by={<Glyph name="sword" className={cn('size-4', TEXT[sides[k.who]])} />}
          victim={<Face look={EDGE[sides[other]]}>{face(other, k.victim, 32)}</Face>}
        />
      ),
    }
  })
  const takes = one.takes.map((x, i): ReplayEvent => {
    const mark = TAKE_MARK[x.kind]
    return {
      key: `take${i}`,
      t: x.t,
      row: rowOf(x.who),
      layer: 'objectives',
      name: `${takeName(x)}, taken by ${tag(slug[x.who])}`,
      look: TEXT[sides[x.who]],
      mark: <Glyph name={mark} className="size-4" />,
      feed: (
        <KillLine
          killer={<TeamBadge slug={slug[x.who]} tag={tag(slug[x.who])} className="size-8" />}
          by={
            <span data-tone={x.dragon ? DRAGON_TONE[x.dragon] : TONE[mark]}>
              <Glyph name={mark} className="size-6 text-tone" />
            </span>
          }
          victim={null}
        />
      ),
    }
  })
  return [...kills, ...takes].sort((a, b) => a.t - b.t)
}

type SideProps = { one: OneGameOut; who: StepWho; slug: string; t: number; tag: Tag }

function sideOf({ one, who, slug, t, tag }: SideProps): TeamSide {
  const side = sidesOf(one)[who]
  const gold = one.gold.findLast((g) => g.minute * 60 <= t)?.gold_lead ?? 0
  const lead = who === StepWho.team ? gold : -gold
  const row = (seat: Seat) => {
    const now = playerAt(one, who, seat.name, t)
    return {
      key: `${who}${seat.name}`,
      name: seat.name,
      picture: <ChampionIcon name={seat.champion} player={seat.name} size={40} />,
      score: `${now.kills}/${now.deaths}/${now.assists}`,
      dead: now.back !== undefined,
      back: now.back,
      extra: (
        <>
          <span className="w-9 shrink-0 text-caption text-muted-foreground tabular-nums">
            Lv {now.level}
          </span>
          <span className="-mx-px flex h-full min-w-0 flex-1 items-center justify-end gap-0.5 overflow-hidden px-px">
            {now.items.map((x, i) => (
              <span
                key={`${x.icon}${x.t}`}
                className={cn(
                  'flex rounded-sm',
                  i === now.items.length - 1 && 'mr-auto ring-1 ring-gold',
                )}
              >
                <ItemIcon item={x.item} icon={x.icon} size={20} />
              </span>
            ))}
          </span>
        </>
      ),
    }
  }
  return {
    title: (
      <span className="grid w-full grid-cols-1 gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn('flex min-w-0 items-center gap-1.5', TEXT[side])}>
            <TeamBadge slug={slug} tag={tag(slug)} className="size-5" />
            <span className="truncate">
              <TeamName slug={slug} />
            </span>
          </span>
          {lead > 0 && <span className="text-tone-gold tabular-nums">{goldText(lead)}</span>}
        </span>
        <span className="flex flex-wrap gap-x-2 font-normal tabular-nums">
          {[
            ['Kills', 'sword', one.fights.filter((k) => k.t <= t && k.who === who).length] as const,
            ...TALLY.map(([label, mark, kinds]) => {
              const taken = one.takes.filter(
                (x) => x.t <= t && x.who === who && kinds.includes(x.kind as TakeKind),
              )
              return [label, mark, taken.length] as const
            }),
          ].map(([label, mark, count]) => (
            <span key={label} data-tone={TONE[mark]} className="flex items-center gap-1">
              <Glyph name={mark} className="size-4 text-tone" />
              <span className="sr-only">{label} </span>
              {count}
            </span>
          ))}
        </span>
      </span>
    ),
    rows: one.seats.filter((s) => s.who === who).map(row),
  }
}

export function GameMap({ s, game, team }: MatchPartProps) {
  const { pending, res, one } = useGame(team, s.key, game.game_number)
  const { options } = useTeamList()
  if (pending) return <Skeleton role="status" aria-label="Loading" className="late-in h-120" />
  if (!one) return <FailedNote res={res} />
  if (one.paths.length === 0) return <Note>No replay for this game.</Note>
  const sides = sidesOf(one)
  const tag: Tag = (slug) => options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)
  const tracks = one.paths.map(({ who, name, steps }) => {
    const champion = one.seats.find((x) => x.who === who && x.name === name)?.champion
    return {
      key: `${who}${name}`,
      name: champion ? `${name}, ${champion}` : name,
      look: EDGE[sides[who]],
      ink: TEXT[sides[who]],
      picture: champion && <ChampionIcon name={champion} size={32} bare />,
      steps,
      out: deathsOf(one, who, name, steps),
      rings: one.ultimates.filter((u) => u.who === who && u.name === name).map((u) => u.t),
    }
  })
  return (
    <MapPlayer
      key={`${one.key}${one.game_number}`}
      label="The map"
      floor={
        <img
          src={MAP_IMAGE}
          alt=""
          className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
        />
      }
      speed={30}
      step={5}
      length={one.length_s}
      start={one.fights[0]?.t}
      tracks={tracks}
      events={eventsOf(one, team, tag)}
      layers={LAYERS}
      rows={[`Events of ${tag(team)}`, `Events of ${tag(one.opponent)}`]}
      ground={(t, on) => (
        <Ground
          one={one}
          tracks={tracks}
          t={t}
          on={on}
          teams={{ team: tag(team), opponent: tag(one.opponent) }}
        />
      )}
      legend={(on) => <ReplayLegend one={one} on={on} />}
      teams={(t) => [
        sideOf({ one, who: StepWho.team, slug: team, t, tag }),
        sideOf({ one, who: StepWho.opponent, slug: one.opponent, t, tag }),
      ]}
    />
  )
}
