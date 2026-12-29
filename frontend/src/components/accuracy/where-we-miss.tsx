import { type AccuracyOut, type StepOutcome, StepKind } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { Stack } from '@/components/shared/stack'
import { MISS, missReasons } from '@/lib/forecast/miss'
import { fraction, percentText } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'

const HIT = 'hit'
const NAME = { [HIT]: 'In our five names', ...MISS } as const
const FILL = {
  [HIT]: 'bg-chart-1 text-primary-foreground',
  close: 'bg-chart-2 text-background',
  new_to_player: 'bg-chart-5 text-primary-foreground',
  rare_ban: 'bg-chart-1/35 text-foreground',
  unseen: 'bg-chart-2/35 text-foreground',
  other: 'bg-chart-5/35 text-foreground',
} as const
const ENDS = [HIT, ...missReasons] as const

const GROUPS = [
  { name: 'First picks', kind: StepKind.pick, phase: 1 },
  { name: 'Later picks', kind: StepKind.pick, phase: 2 },
  { name: 'First bans', kind: StepKind.ban, phase: 1 },
  { name: 'Later bans', kind: StepKind.ban, phase: 2 },
]

const endOf = (x: StepOutcome) => x.miss ?? HIT

/** For each part of the draft: how often the champion was in our five, and why it was not. */
export function WhereWeMiss({ steps }: Pick<AccuracyOut, 'steps'>) {
  if (!steps?.length) return null
  const seen = ENDS.filter((end) => steps.some((x) => endOf(x) === end))
  return (
    <Block
      mark="ban"
      title="Where do our draft lists miss?"
      lead="Every ban and pick of the latest season, by where the champion stood on our list."
      sub="A player can only be new to a champion once, and no list from earlier games sees that coming."
    >
      <Legend items={seen.map((end) => ({ name: NAME[end], look: FILL[end] }))} />
      <ul className="grid gap-4">
        {GROUPS.map((g) => {
          const mine = steps.filter((x) => x.kind === g.kind && x.phase === g.phase)
          const hit = mine.find((x) => x.miss === null)
          if (!hit) return null
          return (
            <li
              key={g.name}
              className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[7rem_1fr_9rem]"
            >
              <span className="font-medium">{g.name}</span>
              <Stack
                total={hit.steps.total}
                parts={ENDS.flatMap((end) => {
                  const x = mine.find((y) => endOf(y) === end)
                  if (!x) return []
                  const text = percentText(x.steps)
                  return [
                    {
                      key: end,
                      count: x.steps.count,
                      fill: FILL[end],
                      text,
                      tip: tip(NAME[end], `${text} · ${fraction(x.steps)} ${g.name.toLowerCase()}`),
                    },
                  ]
                })}
              />
              <span className="sm:text-right">
                <strong>{percentText(hit.steps)}</strong>{' '}
                <span className="xn">{fraction(hit.steps)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
