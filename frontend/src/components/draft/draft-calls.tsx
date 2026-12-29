import type { BucketRow } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { HeatCell } from '../shared/heat-cell'
import { solid, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'

/** Their top champion in game 1 and games 3 to 5, over the games where it was still open. Under 8 of those: left out. */
export function fearlessSentence(rows: BucketRow[]) {
  const said = [0, 2, 3, 4].flatMap((g) => {
    const top = rows
      .filter((r) => solid(r.team[g]))
      .sort((a, b) => rankOf(b.team[g]) - rankOf(a.team[g]))[0]
    if (!top) return []
    const { count, total } = top.team[g]
    return [`${top.champion} in game ${g + 1} (${count} of ${total} games where it was open)`]
  })
  return said.length ? `Their most picked or banned champion: ${said.join(', ')}.` : ''
}

/** Game 1 to 5 as five small cells per champion: shade is the share, the text is x/n; hover for the sentence. */
export function FearlessStrip({ rows }: { rows: BucketRow[] }) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-5 gap-1.5 text-center text-label text-muted-foreground sm:grid-cols-[7.5rem_repeat(5,1fr)]">
        <span className="hidden sm:block" />
        {[1, 2, 3, 4, 5].map((g) => (
          <span key={g}>Game {g}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.champion}
          className="grid grid-cols-5 items-center gap-1.5 sm:grid-cols-[7.5rem_repeat(5,1fr)]"
        >
          <span className="col-span-5 flex min-w-0 items-center gap-2 sm:col-span-1">
            <ChampionIcon name={row.champion} size={24} />
            <span className="truncate">{row.champion}</span>
          </span>
          {row.team.map((r, i) => {
            const empty = r.total === 0
            const text = tip(
              `${row.champion}, game ${i + 1}`,
              empty ? 'Not open in this window' : `Taken in ${gamesLine(r)} where it was open`,
            )
            return (
              <span key={i} data-tip={empty ? text : undefined} className="grid">
                <HeatCell
                  share={r}
                  depth={empty ? 0 : r.count / r.total}
                  tip={text}
                  className="min-w-0"
                />
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
