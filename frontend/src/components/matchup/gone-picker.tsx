import { once } from '@/lib/query/query'
import { useNavigate } from '@tanstack/react-router'
import { useChampions } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Block } from '@/components/shared/layout'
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
    <Block
      className="mt-(--g) not-print:[contain-intrinsic-block-size:auto_120px]"
      mark="ban"
      title="Fearless: already gone in this series"
      lead=""
      sub=""
    >
      <div className="flex flex-wrap items-center gap-2 text-label">
        <input
          list="gone-champions"
          placeholder="Add a champion"
          aria-label="Add a champion that is gone"
          className="min-h-8 rounded-md border border-input bg-background px-2 text-foreground max-md:min-h-11"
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
            className="flex min-h-8 items-center gap-1.5 rounded-md border border-input px-1.5 text-foreground hover:border-brand hover:bg-accent-tint max-md:min-h-11"
            data-tip="Remove"
          >
            <ChampionIcon name={c} size={20} banned />
            {c} ×
          </button>
        ))}
      </div>
    </Block>
  )
}
