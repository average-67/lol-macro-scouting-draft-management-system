import { type OneGameOut, StepWho } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { TEXT } from '@/components/draft/room/sides'
import { MapPlayer } from '@/components/map/map-player'
import { Landmarks } from '@/components/map/rift-marks'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import { Note, SubHead } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { Skeleton } from '@/components/ui/skeleton'
import { useGame } from '@/hooks/data/use-one-game'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { deathsOf, eventsOf, type GameEvent, goldText, isDown, sidesOf, TALLY } from './game-facts'
import type { MatchPartProps } from './part'

const EDGE = { blue: 'border-rift-blue', red: 'border-rift-red' }
const LATEST = 5

type AtProps = { one: OneGameOut; t: number; events: GameEvent[]; team: string }

function Moment({ one, t, events, team }: AtProps) {
  const sides = sidesOf(one)
  const gold = one.gold.findLast((g) => g.minute * 60 <= t)?.gold_lead ?? 0
  const count = (who: StepWho, kinds: readonly string[]) =>
    one.takes.filter((x) => x.t <= t && x.who === who && kinds.includes(x.kind)).length
  const kills = (who: StepWho) => one.fights.filter((k) => k.t <= t && k.who === who).length
  const rows: [string, GlyphName, string | number, string | number][] = [
    ['Gold lead', 'gold', gold > 0 ? goldText(gold) : '', gold < 0 ? goldText(-gold) : ''],
    ['Kills', 'sword', kills(StepWho.team), kills(StepWho.opponent)],
    ...TALLY.map(([label, mark, kinds]): [string, GlyphName, number, number] => [
      label,
      mark,
      count(StepWho.team, kinds),
      count(StepWho.opponent, kinds),
    ]),
  ]
  const latest = events
    .filter((e) => e.t <= t)
    .slice(-LATEST)
    .reverse()
  return (
    <div className="grid min-w-0 content-start gap-6 @lg:grid-cols-2 @3xl:grid-cols-1">
      <section>
        <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-baseline gap-3 font-semibold">
          <span className={cn('text-right', TEXT[sides.team])}>
            <TeamName slug={team} />
          </span>
          <span className="w-24 text-center text-label font-normal text-muted-foreground tabular-nums">
            {clock(t)}
          </span>
          <span className={TEXT[sides.opponent]}>
            <TeamName slug={one.opponent} />
          </span>
        </div>
        <ul className="divide-y divide-border">
          {rows.map(([label, mark, ours, theirs]) => (
            <li
              key={label}
              data-tone={TONE[mark]}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-1.5 tabular-nums"
            >
              <span className="text-right font-label font-bold">{ours}</span>
              <span className="flex w-24 items-center gap-2 text-label text-muted-foreground">
                <Glyph name={mark} className="size-4 shrink-0 text-tone" />
                {label}
              </span>
              <span className="font-label font-bold">{theirs}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <SubHead>Just happened</SubHead>
        <ol className="grid min-h-40 content-start gap-2">
          {latest.map((e) => (
            <li key={e.key} className="flex items-center gap-2 text-label">
              <span className="w-10 shrink-0 text-muted-foreground tabular-nums">{clock(e.t)}</span>
              <Glyph name={e.mark} className={cn('size-4 shrink-0', TEXT[sides[e.who]])} />
              <span className="min-w-0 break-words">{e.text}</span>
            </li>
          ))}
          {latest.length === 0 && (
            <li className="text-label text-muted-foreground">Nothing yet.</li>
          )}
        </ol>
      </section>
    </div>
  )
}

export function GameMap({ s, game, team }: MatchPartProps) {
  const { pending, res, one } = useGame(team, s.key, game.game_number)
  if (pending) return <Skeleton role="status" aria-label="Loading" className="late-in h-120" />
  if (!one) return <FailedNote res={res} />
  if (one.paths.length === 0) return <Note>Where the players went is not in the data.</Note>
  const sides = sidesOf(one)
  const events = eventsOf(one)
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
      markName="kill"
      tracks={one.paths.map(({ who, name, steps }) => {
        const champion = one.seats.find((x) => x.who === who && x.name === name)?.champion
        return {
          key: `${who}${name}`,
          name: champion ? `${name}, ${champion}` : name,
          look: EDGE[sides[who]],
          picture: champion && <ChampionIcon name={champion} size={32} />,
          steps,
          out: deathsOf(one, who, name, steps),
        }
      })}
      marks={one.fights.map((k, i) => ({
        key: String(i),
        t: k.t,
        u: k.u,
        v: k.v,
        name: `${clock(k.t)}: ${k.killer ? `${k.killer} killed ${k.victim}` : `${k.victim} died`}`,
        look: TEXT[sides[k.who]],
      }))}
      ground={(t) => <Landmarks skip={(m) => isDown(m, one.takes, sides, t)} />}
    >
      {(t) => <Moment one={one} t={t} events={events} team={team} />}
    </MapPlayer>
  )
}
