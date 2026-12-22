import type { ReactNode } from 'react'
import { type Line, Verdict } from './layout'

type VerdictLinesProps = { lines: Line[]; empty?: string; children?: ReactNode }

export function VerdictLines({
  lines,
  empty = 'No clear pattern in this window.',
  children,
}: VerdictLinesProps) {
  const [first, ...more] = lines
  return (
    <Verdict line={first} empty={empty}>
      {more.map((l) => (
        <div key={l.lead} className="basis-full">
          <span className="font-semibold text-foreground">{l.lead}</span> {l.rest}
        </div>
      ))}
      {children}
    </Verdict>
  )
}
