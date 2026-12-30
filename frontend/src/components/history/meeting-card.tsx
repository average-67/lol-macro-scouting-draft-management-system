import { ChevronRight } from 'lucide-react'
import { type HistorySeries, StepKind, StepWho } from '@/api/generated'
import { ChampionIcon, WideArt } from '@/components/shared/champion-icon'
import { FILL } from '@/components/draft/sides'
import { DateText } from '@/components/shared/date-text'
import { GoLink } from '@/components/shared/go'
import type { Go } from '@/lib/nav/go'
import { tipOn } from '@/lib/app/tips'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const wordOf = ({ won }: HistorySeries) => (won === null ? 'Level' : won ? 'Won' : 'Lost')

const lookOf = (won: boolean | null) =>
  won === null ? '' : won ? 'text-positive' : 'text-negative'

const firstPick = ({ games: [game] }: HistorySeries) =>
  game?.steps.find((s) => s.who === StepWho.team && s.kind === StepKind.pick)?.champion ??
  game?.picks[0]

type MeetingCardProps = { s: HistorySeries; go?: Go }

export function MeetingCard({ s, go }: MeetingCardProps) {
  const art = firstPick(s)
  const word = wordOf(s)
  const score = `${s.score.count}:${s.score.total - s.score.count}`
  return (
    <article className="group/match lift relative isolate h-full overflow-hidden rounded-md border border-transparent bg-raised p-3 hover:border-(--line-strong)">
      {art && (
        <span
          aria-hidden
          className="absolute inset-y-0 right-0 -z-10 w-3/5 [mask-image:linear-gradient(to_right,transparent,black)] opacity-60"
        >
          <WideArt name={art} />
        </span>
      )}
      <p className="text-label text-muted-foreground">
        <DateText date={s.date} />
      </p>
      <GoLink
        go={go}
        whole
        label={`${word} ${score}, ${dateTip(s.date)}, ${s.event}`}
        className="mt-1 flex w-fit items-center gap-2"
      >
        <span className={cn('font-label text-kpi font-bold tabular-nums', lookOf(s.won))}>
          {score}
        </span>
        <span className="text-label font-medium">{word}</span>
        {go && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
      </GoLink>
      <ul aria-label="Games" className="mt-3 flex gap-1">
        {s.games.map((g) => (
          <li
            key={g.game_number}
            {...tipOn({
              title: `Game ${g.game_number}`,
              sub: g.won ? 'Won' : 'Lost',
              rows: [
                {
                  name: g.side === 'blue' ? 'Blue side' : 'Red side',
                  look: FILL[g.side],
                  value: g.first_pick ? 'First pick' : undefined,
                },
              ],
              strips: [
                {
                  name: 'Their picks',
                  icons: g.picks.map((c) => ({
                    name: c,
                    icon: <ChampionIcon name={c} bare />,
                  })),
                },
              ],
            })}
            tabIndex={0}
            className={cn(
              'relative z-2 grid h-7 w-9 place-items-center rounded-sm bg-card font-label text-caption font-bold focus-visible:outline-2 focus-visible:outline-ring',
              lookOf(g.won),
            )}
          >
            {g.won ? 'W' : 'L'}
          </li>
        ))}
      </ul>
    </article>
  )
}
