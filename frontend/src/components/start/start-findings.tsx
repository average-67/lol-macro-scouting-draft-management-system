import type { EvalRow, HabitsOut, ReferenceOut } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { RateText } from '../shared/rate'
import { confident, solid } from '@/lib/stats/rate'
import type { HeldItem, Sure } from './start-blocks'

export const latest = (r?: ReferenceOut) =>
  Math.max(0, ...(r?.evaluation ?? []).map((e) => e.season))

/** The latest season's test of one kind of list, when it beat the plain league list there. */
function tested(r: ReferenceOut | undefined, kind: EvalRow['kind'], phase: number) {
  const e = r?.evaluation.find(
    (x) => x.season === latest(r) && x.kind === kind && x.phase === phase && x.lists === 'all',
  )
  return e && e.league && solid(e.hit) && e.hit.x / e.hit.n > e.league.x / e.league.n
    ? e
    : undefined
}

const HeldLine = ({ e, what }: { e: EvalRow; what: string }) => (
  <>
    {what} {e.hit.x}/{e.hit.n} times in {e.season}. A plain list of the most common champions did it{' '}
    {e.league!.x}/{e.league!.n} times.
  </>
)

/** Up to three tested findings: their first pick, then the bans that take a champion away from you. Each also needs a confident number for this team (30%+ of 10+ games): a kind of list that held league-wide says little about a champion they pick one game in ten. */
export function sureCards(h: HabitsOut, r: ReferenceOut | undefined): Sure[] {
  const out: Sure[] = []
  const icons = (list: string[], banned?: boolean) => (
    <span className="flex -space-x-2">
      {list.slice(0, 3).map((c) => (
        <ChampionIcon key={c} name={c} size={36} banned={banned} />
      ))}
    </span>
  )
  const first = h.first_picks[0]
  const firstTest = tested(r, 'pick_first', 1)
  if (firstTest && confident(first?.rate))
    out.push({
      key: 'first-pick',
      visual: icons([first.champion]),
      sentence: <>Expect {first.champion} as their first pick.</>,
      rate: first.rate,
      held: <HeldLine e={firstTest} what="Our first name was their real first pick" />,
      to: '/teams/$team/draft',
      more: 'Open the Draft board',
    })
  const ban = h.first_bans[0]
  const banTest = tested(r, 'ban_in_list', 1)
  if (banTest && confident(ban?.rate))
    out.push({
      key: 'first-ban',
      visual: icons([ban.champion], true),
      sentence: (
        <>
          They take {ban.champion} away in the first ban phase. Don't build your draft on{' '}
          {ban.champion}.
        </>
      ),
      rate: ban.rate,
      held: (
        <HeldLine e={banTest} what="A five-name ban list like this held the real first-phase ban" />
      ),
      to: '/teams/$team/draft',
      more: 'Open the Draft board',
    })
  return out.slice(0, 3)
}

const HELD: [EvalRow['kind'], number, string][] = [
  ['pick_in_list', 1, 'Real pick in our five, first phase'],
  ['pick_in_list', 2, 'Real pick in our five, second phase'],
  ['pick_first', 1, 'Real first pick named first'],
  ['ban_in_list', 1, 'Real ban in our five, first phase'],
  ['ban_in_list', 2, 'Real ban in our five, second phase'],
]

export const heldItems = (r: ReferenceOut | undefined): HeldItem[] =>
  HELD.flatMap(([kind, phase, label]) => {
    const e = tested(r, kind, phase)
    return e
      ? [
          {
            key: `${kind}${phase}`,
            label,
            ours: <RateText rate={e.hit} />,
            league: e.league && <RateText rate={e.league} compact />,
          },
        ]
      : []
  })
