import type { Answer } from '@/hooks/page-scope'
import { useScope } from '@/hooks/page-scope'

type ScopeLinesProps = { answer: Answer; detail?: number; games?: number; fixed?: boolean }

export function ScopeLines({ answer, detail, games, fixed }: ScopeLinesProps) {
  const { line, note } = useScope(answer, games, fixed)
  return (
    <div
      data-scope
      className="head-sub mt-2 w-fit max-w-[65ch] rounded-sm bg-card/90 text-label text-muted-foreground"
    >
      {line}
      {!!detail && detail < answer.games && `, ${detail} with in-game detail`}
      {note && <p className="text-faint">{note}</p>}
    </div>
  )
}
