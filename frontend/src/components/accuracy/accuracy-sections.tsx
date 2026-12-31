import { Link, useLocation } from '@tanstack/react-router'
import { Check, Minus } from 'lucide-react'
import { Pair } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { APP } from '@/lib/game/app'
import {
  type CallRow,
  callsOf,
  TABS,
  tally,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { FAMILIES, type Test, testOf } from '@/components/accuracy/accuracy-copy'
import { Share } from '@/components/shared/charts/share'
import { countText, isFaded } from '@/lib/stats/shapes'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { getSavedTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'
import { cn } from '@/lib/utils'

const Mark = ({ good }: { good: boolean }) =>
  good ? (
    <Check aria-hidden className="size-4 shrink-0 text-positive" strokeWidth={3} />
  ) : (
    <Minus aria-hidden className="size-4 shrink-0 text-faint" />
  )

function tested(rows: CallRow[], t: Test) {
  const sizes = rows.map((r) => r.ours?.total ?? r.sample ?? 0).filter((n) => n > 0)
  const [low, high] = [Math.min(...sizes), Math.max(...sizes)]
  const size = low === high ? countText(high) : `${countText(low)} to ${countText(high)}`
  return [
    sizes.length > 0 && `Tested on ${size} ${unitOf(rows[0], t.on)}.`,
    t.guess && `Plain guess: ${t.guess}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

const useAsked = () => useLocation({ select: (at) => at.hash })

type CallProps = { rows: CallRow[]; test: Test }

function Call({ rows, test }: CallProps) {
  const [r] = rows
  const many = rows.length > 1
  const asked = useAsked()
  const chosen = !many && asked === r.kind
  const v = verdictOf(r)
  const passed = rows.filter((x) => x.better).length
  const strong = rows.filter((x) => x.strong_teams)
  return (
    <li
      id={many ? undefined : r.kind}
      aria-current={chosen || undefined}
      className={cn(
        'grid scroll-mt-20 lg:scroll-mt-6 gap-x-8 gap-y-2 py-4 lg:grid-cols-2',
        chosen ? 'chosen -mx-3 rounded-md px-3' : 'first:pt-0 last:pb-0',
      )}
    >
      <div>
        <h3 className="text-section font-semibold">{test.name}</h3>
        <p>{test.right}</p>
        <p className="mt-1 text-label text-muted-foreground">{tested(rows, test)}</p>
        {strong.length > 0 && (
          <p className="mt-1 text-label text-muted-foreground">
            {many && `${strong.map((x) => testOf(x.kind).name).join(', ')}: `}
            Mostly because strong teams do it.
          </p>
        )}
      </div>
      <div className="grid content-start gap-2">
        <p className="flex items-center gap-1.5 font-medium">
          <Mark good={many ? passed > 0 : v.good} />
          {many ? `${passed}/${rows.length} better than a guess` : v.text}
        </p>
        {many && (
          <ul className="flex flex-wrap gap-x-2 gap-y-1">
            {rows.map((x) => (
              <li
                key={x.kind}
                id={x.kind}
                aria-current={asked === x.kind || undefined}
                className={cn(
                  'flex scroll-mt-20 lg:scroll-mt-6 items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-label',
                  asked === x.kind && 'chosen',
                )}
              >
                <Mark good={x.better} />
                {testOf(x.kind).name}
                <span className="sr-only">{verdictOf(x).text}</span>
              </li>
            ))}
          </ul>
        )}
        {r.ours && r.guess && (
          <div className="text-label">
            <span className="sr-only">We, then the plain guess:</span>
            <Pair a={r.ours} b={r.guess} unit={unitOf(r, test.on)} />
          </div>
        )}
      </div>
    </li>
  )
}

function grouped(rows: CallRow[]) {
  const out = new Map<string, CallRow[]>()
  for (const r of callsOf(rows)) {
    const key = testOf(r.kind).family ?? r.kind
    out.set(key, [...(out.get(key) ?? []), r])
  }
  return [...out.values()]
}

type TabGroupProps = {
  tab: (typeof TABS)[number]
  rows: CallRow[]
}

const paired = (rows: CallRow[]) =>
  rows.flatMap((r) => (r.ours && r.guess ? [r.ours, r.guess] : []))

function Calls({ rows }: { rows: CallRow[] }) {
  const pairs = paired(rows)
  return (
    <>
      {pairs.length > 0 && (
        <Legend
          items={[
            { name: 'We', look: 'bg-chart-1' },
            { name: 'Guess', look: 'bg-chart-2' },
          ]}
          few={pairs.some(isFaded) && APP.unit}
        />
      )}
      <ul className="divide-y divide-border">
        {grouped(rows).map((found) => {
          const test = testOf(found[0].kind)
          return (
            <Call
              key={found[0].kind}
              rows={found}
              test={found.length > 1 && test.family ? FAMILIES[test.family] : test}
            />
          )
        })}
      </ul>
    </>
  )
}

export function TabGroup({ tab, rows }: TabGroupProps) {
  const saved = getSavedTeam() ?? CLOUD9
  const search = useCarriedSearch(saved, true)
  const { good, total } = tally(rows)
  return (
    <div id={tab.key} className="scroll-mt-20 lg:scroll-mt-6">
      <Block
        mark={tab.mark}
        title={tab.label}
        lead="Each call beside a plain guess on the same question."
        sub="Every call was made from earlier games and checked on later ones it had not seen."
        aside={
          <>
            {total > 0 && `${good}/${total} better than a guess · `}
            <Link to={tab.to} params={{ team: saved }} search={search} className="go">
              Open {tab.label}
            </Link>
          </>
        }
      >
        <Calls rows={rows} />
      </Block>
    </div>
  )
}

export function HistoryCard({ rows }: { rows: CallRow[] }) {
  if (rows.length === 0) return null
  return (
    <Block
      mark="ward"
      title="What do we show only as history?"
      lead="Each was tested the same way. It does not tell the next game."
      sub="The app marks them as History only."
    >
      <Calls rows={rows} />
    </Block>
  )
}

export function CheckCard({ rows }: { rows: CallRow[] }) {
  if (rows.length === 0) return null
  return (
    <Block
      mark="level"
      title="Do our records match GRID's?"
      lead="What the app counts from each game, beside GRID's own totals."
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const test = testOf(r.kind)
          return (
            <li
              key={r.kind}
              id={r.kind}
              className="scroll-mt-20 lg:scroll-mt-6 py-4 first:pt-0 last:pb-0"
            >
              <h3 className="text-section font-semibold">{test.name}</h3>
              <p>{test.right}</p>
              {r.ours && (
                <p className="mt-1 text-label text-muted-foreground">
                  <Share share={r.ours} unit={test.on ?? 'games'} percent /> equal
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
