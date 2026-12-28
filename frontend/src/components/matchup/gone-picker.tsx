import { once } from '@/lib/query/query'
import { useNavigate } from '@tanstack/react-router'
import { useChampions } from '@/api/generated'
import { X } from 'lucide-react'
import { Select } from '@/components/filters/select'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Card } from '@/components/ui/card'
import { usePageSearch } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'

export function GonePicker({ gone }: { gone: string[] }) {
  const search = usePageSearch()
  const navigate = useNavigate()
  const champs = useChampions(once)
  const names = ok(champs.data)?.map((c) => c.name) ?? []
  const set = (next: string[]) =>
    navigate({
      to: '.',
      search: { ...search, gone: next.length ? next.join(',') : undefined },
    })
  return (
    <Card className="mt-(--g) flex flex-wrap items-center gap-2 px-3 py-2">
      <Select
        label="Already gone in this series"
        value=""
        options={names.filter((n) => !gone.includes(n)).map((n) => ({ value: n, label: n }))}
        onChange={(n) => n && set([...gone, n])}
      />
      {gone.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Put ${c} back`}
          onClick={() => set(gone.filter((g) => g !== c))}
          className="flex min-h-8 items-center gap-1.5 rounded-md border border-input pr-2 pl-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ChampionIcon name={c} size={24} banned />
          {c}
          <X aria-hidden className="size-3 text-faint" />
        </button>
      ))}
    </Card>
  )
}
