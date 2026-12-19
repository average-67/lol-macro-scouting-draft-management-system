import type { HabitsOut } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { Block } from '../shared/layout'
import { RateText } from '../shared/rate'
import { DraftDetail } from './draft-detail'
import { Held, TargetBans } from './habits-extra'

const COLUMNS = (h: HabitsOut) => [
  { head: 'Banned first', list: h.first_bans, banned: true },
  { head: 'Picked first', list: h.first_picks, banned: false },
]

export function TheirDraft({ h }: { h: HabitsOut }) {
  return (
    <section aria-label="Their draft" className="mt-8">
      <Block
        attn="repeat"
        title="Which bans and picks repeat?"
        sub="Their first-phase bans and their first pick, out of all their games"
      >
        <div className="grid gap-6 sm:grid-cols-2">
          {COLUMNS(h).map((col) => (
            <div key={col.head} className="min-w-0">
              <div className="mb-1 text-label text-faint">{col.head}</div>
              <ul className="space-y-1.5">
                {col.list.slice(0, 5).map((c) => (
                  <li key={c.champion} className="flex items-center gap-2">
                    <ChampionIcon name={c.champion} size={28} banned={col.banned} />
                    <span className="min-w-0 flex-1 truncate">{c.champion}</span>
                    <Held c={c} />
                    <RateText rate={c.rate} compact />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Block>
      <TargetBans h={h} />
      <details className="group mt-6 border-t border-border pt-4">
        <summary className="cursor-pointer text-section font-semibold">
          More on their draft: record, how they open, champion pool
        </summary>
        <DraftDetail h={h} />
      </details>
    </section>
  )
}
