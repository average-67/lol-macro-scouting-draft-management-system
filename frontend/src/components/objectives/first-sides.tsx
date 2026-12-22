import type { FirstSide } from '@/api/generated'
import { FilterBy } from '@/components/filters/page-filters'
import { Section } from '@/components/shared/section'
import { greyClass, pct, xOfN } from '@/lib/stats/count'

type Row = { name: string; side: Pick<FirstSide, 'took' | 'league'> }

const Dot = ({ at, cls }: { at: number; cls: string }) => (
  <span
    aria-hidden
    className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 ${cls}`}
    style={{ left: `${at}%` }}
  />
)

/** Games they took each first objective first, with the league's blue-side and red-side rate as marks on the same track. */
export function FirstsBySide({ firsts }: { firsts: Row[] }) {
  return (
    <Section
      title="First objectives, by side"
      sub="Games they took it first (filled), beside the league on blue side and on red side"
    >
      <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground">
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-primary" />
          Them
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-side-1" />
          League on{' '}
          <FilterBy param="side" value="blue" name="blue side">
            blue
          </FilterBy>
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 border-2 border-side-2" />
          League on{' '}
          <FilterBy param="side" value="red" name="red side">
            red
          </FilterBy>
        </span>
      </p>
      <ul className="grid gap-4">
        {firsts.map(({ name, side }) => {
          const lg = side.league
          return (
            <li key={name} className="grid gap-1">
              <span>{name.replace('the first ', 'First ')}</span>
              <span className={`relative h-3 rounded-full bg-track ${greyClass(side.took)}`}>
                {lg && <Dot at={pct(lg.blue)} cls="rounded-full border-2 border-side-1 bg-card" />}
                {lg && <Dot at={pct(lg.red)} cls="border-2 border-side-2 bg-card" />}
                <Dot at={pct(side.took)} cls="rounded-full bg-primary" />
              </span>
              <span className="text-caption tabular-nums text-muted-foreground">
                Them {Math.round(pct(side.took))}% ({xOfN(side.took)})
                {lg
                  ? `, league blue ${Math.round(pct(lg.blue))}% (${xOfN(lg.blue)}), red ${Math.round(pct(lg.red))}% (${xOfN(lg.red)})`
                  : ''}
              </span>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
