import { RotateCcw } from 'lucide-react'
import { useContext } from 'react'
import { EditorCtx } from './dnd'

/** Puts the sheet back to the default: every block, registry order, no edits and no blocks of the coach's own. */
export function ResetButton() {
  const ed = useContext(EditorCtx)
  if (!ed) return null
  const reset = () => {
    if (!globalThis.confirm('Reset to the default sheet? Your edits and own blocks are removed.'))
      return
    ed.reset()
    ed.say('Sheet reset to the default.')
  }
  return (
    <div className="no-print mb-2">
      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
      >
        <RotateCcw className="size-3.5" aria-hidden /> Reset to the default sheet
      </button>
    </div>
  )
}
