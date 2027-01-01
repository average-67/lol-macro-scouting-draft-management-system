import { once } from '@/lib/query/query'
import { useNavigate } from '@tanstack/react-router'
import { useChampions } from '@/api/generated'
import { X } from 'lucide-react'
import { Select } from '@/components/filters/select'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { usePageSearch } from '@/hooks/data/use-teams'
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
    <>
      <Select
        label="Already gone in this series"
        value=""
        idle="Add"
        options={names.filter((n) => !gone.includes(n)).map((n) => ({ value: n, label: n }))}
        onChange={(n) => n && set([...gone, n])}
      />
      {gone.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Put ${c} back`}
          onClick={() => set(gone.filter((g) => g !== c))}
          className="tap flex min-h-8 items-center gap-1.5 rounded-md border border-input pr-2 pl-1 text-label hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ChampionIcon name={c} size={24} banned />
          {c}
          <X aria-hidden className="size-3 text-faint" />
        </button>
      ))}
    </>
  )
}
