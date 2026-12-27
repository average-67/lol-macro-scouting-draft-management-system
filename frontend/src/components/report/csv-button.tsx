import { Download } from 'lucide-react'
import { useContext, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { type Exported, sheetCsv } from '@/lib/report/csv'
import { dataLine } from '@/lib/report/lines'
import { Button } from '@/components/ui/button'
import { EditorCtx, OrderCtx } from './dnd'
import { EXTRA_ACTIONS } from './report'

type CsvButtonProps = { known: Record<string, Exported>; team: string; opponent?: string }

const never = () => () => {}
const actions = () => document.getElementById(EXTRA_ACTIONS)

export function CsvButton({ known, team, opponent }: CsvButtonProps) {
  const ed = useContext(EditorCtx)
  const { order } = useContext(OrderCtx)
  const row = useSyncExternalStore(never, actions)
  if (!ed || !row) return null
  const save = () => {
    const csv = sheetCsv(ed.draft, order, known, dataLine())
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `report-${team}${opponent ? `-vs-${opponent}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return createPortal(
    <Button
      variant="outline"
      onClick={save}
      className="inline-flex h-8 items-center gap-1.5 px-3 text-label"
    >
      <Download className="size-3.5" aria-hidden /> Spreadsheet
    </Button>,
    row,
  )
}
