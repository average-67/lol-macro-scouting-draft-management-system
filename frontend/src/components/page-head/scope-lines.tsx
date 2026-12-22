import type { Answer } from '@/hooks/page-scope'
import { useScope } from '@/hooks/page-scope'
import { WindowLabel } from '@/components/shared/window-label'

type ScopeLinesProps = { answer: Answer; games?: number; fixed?: boolean }

export function ScopeLines({ answer, games, fixed }: ScopeLinesProps) {
  const { line, note, window, games: count, part } = useScope(answer, games, fixed)
  return (
    <div className="head-sub mt-2 w-fit max-w-[65ch] rounded-sm bg-card/90 text-label text-muted-foreground">
      {count === undefined ? line : <WindowLabel window={window} games={count} part={part} />}
      {note && <p className="text-faint">{note}</p>}
    </div>
  )
}
