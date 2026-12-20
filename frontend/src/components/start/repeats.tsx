import type { HabitsOut } from '@/api/generated'
import { Dumbbell } from '../viz/dumbbell'
import { ChampionIcon } from '../shared/champion-icon'
import { Share } from '../shared/count'
import { Block } from '../shared/layout'
import { repeatLabel } from '@/lib/text/flags'
import { versusLeague } from '@/lib/text/verdict'

/** The first three repeats as plain lines: what they did, how often, and against the league. Records, no verdict. */
export function KeyFindings({ h }: { h: HabitsOut }) {
  const top = h.repeats.slice(0, 3)
  if (top.length === 0) return null
  return (
    <Block attn="key-findings" title="What they repeat" sub="Their top three, out of their games">
      <ol className="grid gap-2.5">
        {top.map((r) => (
          <li key={`${r.kind}-${r.champion}`} className="flex flex-wrap items-center gap-x-2.5">
            <ChampionIcon name={r.champion} size={28} banned={r.kind === 'ban'} />
            <span className="font-medium">{repeatLabel(r)}</span>
            <Share value={r.rate} />
            <span className="text-label text-muted-foreground">
              {versusLeague(r.rate, r.league)}
            </span>
          </li>
        ))}
      </ol>
    </Block>
  )
}

/** Every repeat as team against league, one dot each. */
export function RepeatsList({ h }: { h: HabitsOut }) {
  if (h.repeats.length === 0) return null
  return (
    <Block
      attn="repeat"
      title="Which bans and picks repeat?"
      sub="Picks, bans and first picks in at least 2 games; the grey dot is the league"
    >
      <Dumbbell
        label="Repeats, team against league"
        teamName="They"
        rows={h.repeats.slice(0, 10).map((r) => ({
          key: `${r.kind}-${r.champion}`,
          label: repeatLabel(r),
          team: r.rate,
          league: r.league,
        }))}
      />
    </Block>
  )
}
