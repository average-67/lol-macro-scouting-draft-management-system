import { Block } from '@/components/shared/layout'
import type { FirstSide } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { FilterBy } from '@/components/filters/page-filters'
import { pct } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { shareText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'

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
    <Block
      className="mt-(--g)"
      mark="dragon"
      title="Do they take the first objectives for their side?"
      lead="Bar: them. The marks: the league on blue and on red side."
      sub="Games they took it first, out of the games where one fell."
    >
      <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground">
        <span>
          <span className="mr-1.5 inline-block h-2 w-4 rounded-full bg-bar" />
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
      <ul className="grid gap-1">
        {firsts.map(({ name, side }) => {
          const lg = side.league
          const title = name.replace('the first ', 'First ')
          return (
            <li
              key={name}
              data-tip={tip(
                title,
                gamesLine(side.took),
                againstLine(side.took, lg && pct(lg.blue), 'the league on blue side'),
                againstLine(side.took, lg && pct(lg.red), 'the league on red side'),
              )}
              className={`row-live grid items-center gap-x-3 gap-y-1 rounded-sm px-1.5 py-1 sm:grid-cols-[10rem_1fr_8.5rem] ${greyClass(side.took)}`}
            >
              <span>{title}</span>
              <span className="relative h-2 rounded-full bg-track">
                <span
                  aria-hidden
                  className="bar-fill absolute inset-y-0 left-0 rounded-full bg-bar"
                  style={{ width: `${pct(side.took)}%` }}
                />
                {lg && <Dot at={pct(lg.blue)} cls="rounded-full border-2 border-side-1 bg-card" />}
                {lg && <Dot at={pct(lg.red)} cls="border-2 border-side-2 bg-card" />}
              </span>
              <Share share={side.took} unit="games" percent compact className="sm:text-right" />
              {lg && (
                <span className="sr-only">
                  League blue {shareText(lg.blue)}, red {shareText(lg.red)}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
