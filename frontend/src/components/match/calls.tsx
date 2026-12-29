import { type ReplayOut, type ReplayStep, StepKind, useReplay } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Mark } from '@/components/forecast/outcome'
import { BarList } from '@/components/shared/bars'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { GoPicture } from '@/components/shared/go'
import { Holds } from '@/components/shared/holds'
import { Block, Note, SubHead } from '@/components/shared/layout'
import { ChampionName, TeamName } from '@/components/shared/names'
import { Ring } from '@/components/shared/plots'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { MISS, missReasons, stood } from '@/lib/forecast/miss'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import type { MatchPartProps } from './part'

const UNIT = 'bans and picks'

type StepProps = { s: ReplayStep; team: string }

/** What was taken, where it stood on our list, and the five names we gave before it. */
function Step({ s, team }: StepProps) {
  const links = useLinks()
  const taken = s.played[0]
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 py-2 @sm:grid-cols-[2.75rem_minmax(0,1fr)_auto]">
      {taken ? (
        <ChampionIcon
          name={taken}
          size={44}
          banned={s.kind === StepKind.ban}
          className="rounded-md"
        />
      ) : (
        <span aria-hidden className="size-11 rounded-md bg-track" />
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-1 font-medium">
          {s.hit !== null && <Mark right={s.hit} />}
          {taken ? <ChampionName name={taken} of={team} /> : 'No ban'}
        </span>
        <span className="block text-label text-pretty text-muted-foreground">
          {s.kind === StepKind.ban ? 'Ban' : 'Pick'}, step {s.step}: {stood(s)}
        </span>
      </span>
      {s.shown.length > 0 && (
        <span className="flex gap-1 max-@sm:col-start-2">
          {s.shown.map((c) => (
            <GoPicture key={c} go={c === taken ? undefined : links.champion(c)} label={c}>
              <ChampionIcon
                name={c}
                size={28}
                className={cn('rounded-md', c === taken && 'outline-2 outline-positive')}
              />
            </GoPicture>
          ))}
        </span>
      )}
    </li>
  )
}

type TeamStepsProps = { r: ReplayOut; team: string; game: number }

function TeamSteps({ r, team, game }: TeamStepsProps) {
  const steps = r.games.find((g) => g.game_number === game)?.steps ?? []
  return (
    <section className="@container min-w-0">
      <SubHead>
        <TeamName slug={team} />
      </SubHead>
      {steps.length ? (
        <ol className="divide-y divide-border">
          {steps.map((s) => (
            <Step key={s.step} s={s} team={team} />
          ))}
        </ol>
      ) : (
        <Note>The lists for this game are not in the data.</Note>
      )}
    </section>
  )
}

const missesOf = (sides: Side[]) =>
  sides.flatMap(({ r }) => r.games.flatMap((g) => g.steps)).filter((s) => s.hit === false)

function WhyMissed({ sides }: { sides: Side[] }) {
  const misses = missesOf(sides)
  const items = missReasons
    .map((reason) => ({
      key: reason,
      label: MISS[reason],
      share: { count: misses.filter((s) => s.miss === reason).length, total: misses.length },
    }))
    .filter((x) => x.share.count > 0)
  if (!items.length) return null
  return (
    <section>
      <SubHead>Why did we miss the others?</SubHead>
      <BarList items={items} unit="misses" stacked />
    </section>
  )
}

type Side = { team: string; r: ReplayOut }

export function OurCalls({ s, game, team }: MatchPartProps) {
  const { name, options } = useTeamList()
  const known = options.some((t) => t.slug === s.opponent)
  const mine = useReplay(team, s.key, { query: { enabled: s.replay } })
  const theirs = useReplay(s.opponent, s.key, { query: { enabled: s.replay && known } })
  if (!s.replay) return <Note>No lists were scored for this match.</Note>
  if (mine.isPending || (known && theirs.isPending))
    return <Skeleton role="status" aria-label="Loading" className="late-in h-160" />
  const r = ok(mine.data)
  if (!r) return mine.data ? <FailedNote res={mine.data} /> : null
  const other = ok(theirs.data)
  const sides: Side[] = [{ team, r }, ...(other ? [{ team: s.opponent, r: other }] : [])]
  return (
    <Bento page="match-calls">
      <Tile id="called" span={4}>
        <Block
          mark="crown"
          title="How many did we call?"
          lead="Bans and picks of the whole match that were among our five names."
          sub="Each list counts earlier games only. The marks below open its test on games it never saw."
        >
          <div className="grid content-start gap-5">
            <div className="grid grid-cols-2 justify-items-center gap-3">
              {sides.map((x) => (
                <Ring key={x.team} share={x.r.hit} label={name(x.team)} unit={UNIT} />
              ))}
            </div>
            <WhyMissed sides={sides} />
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground">
              <span>
                Ban list: <Holds kind="ban_in_list" />
              </span>
              <span>
                Pick list: <Holds kind="pick_in_list" />
              </span>
            </p>
          </div>
        </Block>
      </Tile>
      <Tile id="steps" span={8}>
        <Block
          mark="ban"
          title="What did we say before each step?"
          lead="What was taken, and the five names we gave before it."
          sub="A green frame marks the name that was taken. The place is where it stood on our whole list."
          aside={`Game ${game.game_number}`}
        >
          <div className={cn('grid gap-x-8 gap-y-6', other && 'xl:grid-cols-2')}>
            {sides.map((x) => (
              <TeamSteps key={x.team} {...x} game={game.game_number} />
            ))}
          </div>
        </Block>
      </Tile>
    </Bento>
  )
}
