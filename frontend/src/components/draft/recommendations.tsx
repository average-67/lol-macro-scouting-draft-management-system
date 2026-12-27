import type { Board, Option, Role } from '@/api/generated'
import { type PoolEffect, ROLES } from '@/lib/draft/series'
import { ChampionIcon, LoadingArt, Spells } from '../shared/champion-icon'
import { Share } from '../shared/share'
import { RoleSplit } from './role-split'
import { WhyText, whyTip } from '../shared/why-text'

export function Recommendations({
  b,
  us,
  onPick,
  effect,
}: {
  b: Board
  us: string
  onPick: (champion: string, role?: Role | null) => void
  effect: PoolEffect
}) {
  const { next, next_team: team } = b.state
  const o = b.options
  if (!next || !team || !o) return null
  const ours = team === us
  const list: Option[] =
    o.kind === 'pick'
      ? (o.role_order ?? [])
          .slice(0, 4)
          .flatMap((r) => o.options.filter((x) => x.role === r).slice(0, 1))
      : o.options.slice(0, 4)
  const [top, ...rest] = list
  return (
    <div>
      {top && (
        <button
          type="button"
          data-rec="top"
          data-tip={whyTip(top)}
          onClick={() => onPick(top.champion, top.role)}
          className="row-live flex w-full gap-3 overflow-hidden rounded-lg border border-border bg-background p-2.5 text-left"
        >
          <LoadingArt
            name={top.champion}
            className="h-[108px] w-[60px] shrink-0 rounded-md object-cover"
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2 text-section font-semibold">
              {ours ? (next.kind === 'ban' ? 'Ban' : 'Pick') : 'Expect'} {top.champion}
              {top.role && (
                <span className="text-label font-normal text-muted-foreground">
                  {ROLES[top.role]}
                </span>
              )}
            </span>
            <Share share={top.rate} className="mt-0.5 block text-label" unit="games" percent />
            {top.in_pool_of && (
              <span className="block text-label text-muted-foreground">
                In {top.in_pool_of}'s pool
              </span>
            )}
            <RoleSplit x={top} />
            <span className="mt-1 block">
              <Spells name={top.champion} size={20} />
            </span>
            <ul className="mt-1.5 space-y-0.5 text-label text-muted-foreground">
              {top.why.slice(0, 3).map((w, i) => (
                <li key={i}>
                  <WhyText w={w} />
                </li>
              ))}
            </ul>
            <span className="mt-1.5 block text-caption text-faint">
              {next.kind === 'ban'
                ? 'A ban never locks a champion in Fearless.'
                : effect
                  ? `Locks it for both teams when this game ends: ${effect.later} later ${effect.later === 1 ? 'game' : 'games'} start with ${effect.after} of ${effect.open} open.`
                  : 'Last possible game: nothing left to lock.'}
            </span>
          </span>
        </button>
      )}
      <ul className="mt-1.5 divide-y divide-border">
        {rest.map((x) => (
          <li key={`${x.champion}${x.role}`}>
            <button
              type="button"
              data-tip={whyTip(x)}
              onClick={() => onPick(x.champion, x.role)}
              className="row-live flex w-full items-center gap-2.5 py-1.5 text-left"
            >
              <ChampionIcon name={x.champion} size={36} />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{x.champion}</span>
                {x.role && <span className="ml-2 text-label text-faint">{ROLES[x.role]}</span>}
                <span className="block truncate text-label text-muted-foreground">
                  {x.why[0] && <WhyText w={x.why[0]} />}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
