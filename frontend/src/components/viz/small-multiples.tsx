import { RankedList, type RankedItem } from './ranked-list'

export type Panel = { key: string; title: string; items: RankedItem[] }

export function SmallMultiples({
  panels,
  unit = 'games',
  label,
}: {
  panels: Panel[]
  unit?: string
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {panels.map((p) => (
        <section key={p.key} className="grid content-start gap-2">
          <h4 className="font-medium">{p.title}</h4>
          <RankedList items={p.items} unit={unit} label={`${label}: ${p.title}`} />
        </section>
      ))}
    </div>
  )
}
