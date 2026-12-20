import type { AccuracyOut, AccuracyRow as Row } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { greyClass } from '@/lib/stats/count'
import { heldLine, RESULT_WORD } from '@/lib/text/verdict'
import { CLAIMS, HISTORY } from './accuracy-copy'

/** One call, one line: what was claimed, whether it holds up, how often it held on games it never saw. */
export function AccuracyRow({ row }: { row: Row }) {
  const line = heldLine(row)
  return (
    <li id={row.kind} className={`py-2 ${row.ours ? greyClass(row.ours) : ''}`}>
      <span className="font-medium">{CLAIMS[row.kind]}</span>
      <span className="ml-2 text-label text-muted-foreground">{RESULT_WORD[row.result]}</span>
      {line && (
        <p className="text-label text-muted-foreground">
          {line[0]!.toUpperCase() + line.slice(1)}.
        </p>
      )}
    </li>
  )
}

export function AccuracyBody({ r }: { r: AccuracyOut }) {
  return (
    <>
      <Block title="How sure are we?" sub="Each call, tested on games the app never saw">
        <ul className="divide-y divide-border">
          {r.rows.map((row) => (
            <AccuracyRow key={row.kind} row={row} />
          ))}
        </ul>
      </Block>
      {r.history_only.length > 0 && (
        <Block
          className="mt-[18px]"
          title="Shown as history only"
          sub="What happened, not a forecast"
        >
          <ul className="grid gap-x-8 gap-y-1 md:grid-cols-2">
            {r.history_only.map((k) => (
              <li key={k}>{HISTORY[k]}</li>
            ))}
          </ul>
        </Block>
      )}
    </>
  )
}
