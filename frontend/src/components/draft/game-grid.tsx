import type { ReactElement } from 'react'
import type { Option, Share } from '@/api/generated'
import { GoPicture } from '@/components/shared/go'
import { ChampionIcon, WideArt } from '@/components/shared/champion-icon'
import { PhotoTile } from '@/components/shared/photo-tile'
import { withCounts } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { Legend } from '@/components/shared/legend'
import { greyClass } from '@/lib/stats/count'
import { percentText, solid } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'

export type Entry = { champion: string; share: Share; fresh?: boolean }
type Cell = Entry[] | ReactElement | string | undefined
type GameCardsProps = {
  label: string
  of?: string
  columns: { title: string; note?: string; team?: string }[]
  rows: { name: string; banned?: boolean; cells: Cell[] }[]
}

export const entries = (rows: { champion: string; rate: Share }[]): Entry[] =>
  rows.map((r) => ({ champion: r.champion, share: r.rate }))

export const optionEntries = (rows: Option[]): Entry[] =>
  rows.map((o) => ({ champion: o.champion, share: o.rate }))

export function markFresh(cells: Entry[][]): Entry[][] {
  const seen = new Set<string>()
  return cells.map((cell, i) => {
    const marked = cell.map((e) => ({
      ...e,
      fresh: i > 0 && solid(e.share) && !seen.has(e.champion),
    }))
    for (const e of cell) seen.add(e.champion)
    return marked
  })
}

type IconsProps = { list: Entry[]; banned?: boolean; of?: string }

function Icons({ list, banned, of }: IconsProps) {
  const links = useLinks(of)
  return (
    <ul className="grid max-w-60 grid-cols-5 gap-1.5">
      {list.map((e) => (
        <li
          key={e.champion}
          {...tipOn<HTMLLIElement>(
            shareCard(e.champion, e.share, {
              sub: banned ? 'Banned' : 'Picked',
              hint: e.fresh ? 'New in this game of the series' : undefined,
            }),
          )}
          className={cn('grid justify-items-center gap-0.5 rounded-sm', greyClass(e.share))}
        >
          <GoPicture go={links.champion(e.champion)} label={e.champion}>
            <ChampionIcon
              name={e.champion}
              size={30}
              banned={banned}
              bare
              className={cn('rounded-md', e.fresh && 'outline-2 outline-gold')}
            />
          </GoPicture>
          <span className="text-caption tabular-nums">{percentText(e.share)}</span>
        </li>
      ))}
    </ul>
  )
}

/** One card a game or a team: its first champion as the picture, the others under it. */
export function GameCards({ label, of, columns, rows }: GameCardsProps) {
  const fresh = rows.some((r) =>
    r.cells.some((cell) => Array.isArray(cell) && cell.some((e) => e.fresh)),
  )
  return (
    <>
      {fresh && <Legend items={[{ name: 'Not seen before', look: 'border-2 border-gold' }]} />}
      <ul
        aria-label={label}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-3"
      >
        {columns.map((c, i) => (
          <GameCard
            key={c.title}
            title={c.title}
            note={c.note}
            of={c.team ?? of}
            rows={rows.map((r) => ({
              name: r.name,
              banned: r.banned,
              cell: r.cells[i],
            }))}
          />
        ))}
      </ul>
    </>
  )
}

type GameCardProps = {
  title: string
  note?: string
  of?: string
  rows: { name: string; banned?: boolean; cell: Cell }[]
}

function GameCard({ title, note, of, rows }: GameCardProps) {
  const links = useLinks(of)
  const lead = rows.find((r) => !r.banned && Array.isArray(r.cell) && r.cell.length > 0)
  const [first] = (lead?.cell ?? []) as Entry[]
  return (
    <li className="flex min-w-0 flex-col rounded-lg bg-raised">
      {first ? (
        <PhotoTile
          go={links.champion(first.champion)}
          tip={shareCard(first.champion, first.share)}
          art={<WideArt name={first.champion} />}
          above={
            <>
              <b className="text-white">{title}</b> {note}
            </>
          }
          name={first.champion}
          share={first.share}
          className={cn('h-36', first.fresh && 'outline-2 -outline-offset-2 outline-gold')}
        />
      ) : (
        <p className="p-3 font-semibold">
          {title} {note && <span className="xn">{note}</span>}
        </p>
      )}
      <dl className="grid grow content-between gap-4 p-3">
        {rows.map((r) => {
          const cell = r === lead ? (r.cell as Entry[]).slice(1) : r.cell
          return (
            <div key={r.name}>
              <dt className="mb-1.5 text-label text-muted-foreground">{r.name}</dt>
              <dd className="text-label">
                {!Array.isArray(cell) ? (
                  withCounts(cell) || '—'
                ) : cell.length > 0 ? (
                  <Icons list={cell} banned={r.banned} of={of} />
                ) : (
                  '—'
                )}
              </dd>
            </div>
          )
        })}
      </dl>
    </li>
  )
}
