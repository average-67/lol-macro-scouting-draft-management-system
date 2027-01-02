import { chooseTarget, pageOf } from '@/lib/nav/nav'
import { Link, useLocation } from '@tanstack/react-router'
import { Check, Minus } from 'lucide-react'
import { CallBars } from '@/components/accuracy/call-bars'
import { Block } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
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
import { countText } from '@/lib/stats/shapes'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { getSavedTeam } from '@/lib/nav/carry'
import { cn } from '@/lib/utils'

const Mark = ({ good }: { good: boolean }) =>
  good ? (
    <Check aria-hidden className="size-4 shrink-0 text-positive" strokeWidth={3} />
  ) : (
    <Minus aria-hidden className="size-4 shrink-0 text-faint" />
  )

function tested(rows: CallRow[], t: Test) {
  const unit = unitOf(rows[0], t.on)
  const sizes = rows
    .filter((r) => unitOf(r, t.on) === unit)
    .map((r) => r.ours?.total ?? r.sample ?? 0)
    .filter((n) => n > 0)
  const [low, high] = [Math.min(...sizes), Math.max(...sizes)]
  const size = low === high ? countText(high) : `${countText(low)} to ${countText(high)}`
  return [sizes.length > 0 && `${size} ${unit}.`, t.guess && `Guess: ${t.guess}.`]
    .filter(Boolean)
    .join(' ')
}

const inShort = (verdict: string) => verdict.replace(' than a guess', '')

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
        'grid scroll-mt-20 content-start gap-2 border-t border-border py-4 lg:scroll-mt-6',
        chosen && 'chosen rounded-md px-3',
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-section font-semibold">{test.name}</h3>
        <p className="flex shrink-0 items-center gap-1.5 font-medium">
          <Mark good={many ? passed > 0 : v.good} />
          {many ? `${passed}/${rows.length} better` : inShort(v.text)}
        </p>
      </div>
      <p>{test.right}</p>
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
      {!many && r.ours && r.guess && (
        <CallBars ours={r.ours} guess={r.guess} unit={unitOf(r, test.on)} />
      )}
      <p className="text-label text-muted-foreground">{tested(rows, test)}</p>
      {strong.length > 0 && (
        <p className="text-label text-muted-foreground">
          {many && `${strong.map((x) => testOf(x.kind).name).join(', ')}: `}
          Mostly because strong teams do it.
        </p>
      )}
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

const drawsBars = (rows: CallRow[]) => rows.length === 1 && !!rows[0].ours && !!rows[0].guess

function Calls({ rows }: { rows: CallRow[] }) {
  const groups = grouped(rows)
  return (
    <>
      {groups.some(drawsBars) && (
        <Legend
          items={[
            { name: 'We', look: 'bg-chart-1' },
            { name: 'Guess', look: 'bg-chart-2' },
          ]}
        />
      )}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-(--g) lg:grid-cols-2">
        {groups.map((found) => {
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
  const saved = getSavedTeam() ?? undefined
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
            <Link
              {...(saved
                ? { to: tab.to, params: { team: saved }, search }
                : chooseTarget(pageOf(tab.to)))}
              className="go"
            >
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
      title="Shown as history"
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
      title="Records against GRID"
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
