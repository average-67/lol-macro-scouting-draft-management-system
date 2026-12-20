import { useDraftHabits } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { PairedBars, type PairedRow } from '@/components/viz/paired-bars'
import { ok } from '@/lib/query/api'

/** Their results with a pool champion banned against them beside when it was open. */
export function BanImpact({
  opponent,
  name,
  window,
}: {
  opponent: string
  name: string
  window: string
}) {
  const q = useDraftHabits(opponent, { window })
  const rows: PairedRow[] = (ok(q.data)?.champions ?? [])
    .filter((c) => c.ban_impact && c.ban_impact.banned.total > 0)
    .sort((a, b) => b.ban_impact!.banned.total - a.ban_impact!.banned.total)
    .slice(0, 6)
    .map((c) => ({
      key: c.champion,
      label: c.ban_impact!.code === 'no_clear_drop' ? `${c.champion} (no clear drop)` : c.champion,
      with: c.ban_impact!.banned,
      without: c.ban_impact!.open,
    }))
  return (
    <Block
      title={`Which ban hurts ${name} most?`}
      aside={<Holds kind="ban_impact" />}
      sub="Games won when the champion was banned against them, beside games won when it stayed open"
    >
      {q.isPending ? (
        <Skeleton role="status" className="h-24" aria-label="Loading" />
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">
          No pool champion was banned against them in this window.
        </p>
      ) : (
        <ul aria-label="Games won with the champion banned and open" className="grid gap-4">
          {rows.map((r) => (
            <li key={r.key} className="flex items-start gap-3">
              <PickIcon kind="champion" name={r.key} size={32} />
              <div className="min-w-0 flex-1">
                <PairedBars
                  rows={[r]}
                  label={`${r.key}: games won banned and open`}
                  withLabel="Banned"
                  withoutLabel="Open"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}
