import { once } from '@/lib/query/query'
import { useNavigate } from '@tanstack/react-router'
import { useChampions } from '@/api/generated'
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
    <Card className="mt-(--g) flex flex-wrap items-center gap-2 shadow-1 px-3 py-2 text-label text-muted-foreground">
      <span>Fearless: already gone in this series</span>
      <input
        list="gone-champions"
        placeholder="Add a champion"
        aria-label="Add a champion that is gone"
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        onChange={(e) => {
          if (names.includes(e.target.value) && !gone.includes(e.target.value)) {
            set([...gone, e.target.value])
            e.target.value = ''
          }
        }}
      />
      <datalist id="gone-champions">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {gone.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => set(gone.filter((g) => g !== c))}
          className="flex items-center gap-1.5 rounded-md border border-input px-1.5 py-0.5 text-foreground hover:bg-accent"
          title="Remove"
        >
          <ChampionIcon name={c} size={20} banned />
          {c} ×
        </button>
      ))}
    </Card>
  )
}
