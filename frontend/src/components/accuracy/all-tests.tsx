import type { EvalKind, ReferenceOut } from '@/api/generated'
import { noteText } from '@/components/shared/note-text'
import { RateText } from '@/components/shared/rate'
import { TableWrap } from '@/components/shared/viz'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const KIND: Record<EvalKind, string> = {
  ban_in_list: 'Real ban was among the five shown',
  ban_names_gone: 'Shown bans taken by the end of the draft',
  pick_in_list: 'Real pick was among the five shown for its role',
  pick_first: 'Real pick was the first one shown',
  role_first: 'Role picked was the role shown first',
  next_game_in_list: 'Real pick was among the ten shown for its role in the next-game list',
  instead_in_list: 'Real pick was among the three shown instead',
}
const SCOPE = { all: 'All lists', sure: 'Clear first choice', open: 'Open lists' } as const

export function AllTests({ r }: { r: ReferenceOut }) {
  return (
    <>
      <Card asChild className="mt-8 shadow-1 p-5">
        <details>
          <summary className="cursor-pointer text-section font-semibold">Show all tests</summary>
          <div className="mt-3">
            <TableWrap>
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Season</TableHead>
                    <TableHead>What was checked</TableHead>
                    <TableHead>Phase</TableHead>
                    <TableHead>Lists</TableHead>
                    <TableHead className="text-right">Names shown</TableHead>
                    <TableHead className="text-right">Our list</TableHead>
                    <TableHead className="text-right">Plain list</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {r.evaluation.map((e) => (
                    <TableRow
                      key={`${e.season}${e.key}${e.kind}${e.phase}${e.lists}${e.shown}`}
                      className="h-9 row-live"
                    >
                      <TableCell>{e.season}</TableCell>
                      <TableCell>{KIND[e.kind]}</TableCell>
                      <TableCell>{e.phase ?? '—'}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {e.lists ? SCOPE[e.lists] : '—'}
                      </TableCell>
                      <TableCell className="xn text-right">{e.shown}</TableCell>
                      <TableCell className="text-right">
                        <RateText rate={e.hit} />
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {e.league ? <RateText rate={e.league} compact /> : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          </div>
        </details>
      </Card>
      <Card asChild className="mt-3 shadow-1 p-5">
        <details>
          <summary className="cursor-pointer text-section font-semibold">Accuracy notes</summary>
          <ul className="mt-3 space-y-2 text-muted-foreground">
            {r.notes.map((n) => (
              <li key={n.code}>{noteText(n)}</li>
            ))}
          </ul>
        </details>
      </Card>
    </>
  )
}
