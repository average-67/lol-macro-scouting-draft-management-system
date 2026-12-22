import { Download } from 'lucide-react'
import { useContext } from 'react'
import { type Exported, sheetCsv } from '@/lib/report/csv'
import { dataLine } from '@/lib/report/lines'
import { EditorCtx, OrderCtx } from './dnd'

type CsvButtonProps = { known: Record<string, Exported>; team: string; opponent?: string }

export function CsvButton({ known, team, opponent }: CsvButtonProps) {
  const ed = useContext(EditorCtx)
  const { order } = useContext(OrderCtx)
  if (!ed) return null
  const save = () => {
    const csv = sheetCsv(ed.draft, order, known, dataLine())
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `report-${team}${opponent ? `-vs-${opponent}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <button
      type="button"
      onClick={save}
      className="ed-btn no-print mt-2 ml-auto w-fit"
      style={{ display: 'flex' }}
    >
      <Download className="size-3.5" aria-hidden /> Spreadsheet
    </button>
  )
}
