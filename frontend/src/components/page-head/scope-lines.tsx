import type { Answer } from '@/hooks/page-scope'
import { useScope } from '@/hooks/page-scope'

type ScopeLinesProps = { answer: Answer; games?: number; fixed?: boolean }

export function ScopeLines({ answer, games, fixed }: ScopeLinesProps) {
  const { line, note } = useScope(answer, games, fixed)
  return (
    <div
      data-scope
      className="head-sub mt-2 w-fit max-w-[65ch] rounded-sm bg-card/90 text-label text-muted-foreground"
    >
      {line}
      {note && <p className="text-faint">{note}</p>}
    </div>
  )
}
