import type { PlayersOut } from '@/api/generated'
import { PlayerCard } from '@/components/players/player-card'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { type Line, Verdict } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { EmptyState } from '@/components/shared/section'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { useArrival } from '@/hooks/use-arrival'
import { usePick } from '@/hooks/use-pick'
import { useTeamName } from '@/hooks/use-teams'

function verdict(p: PlayersOut): Line[] {
  const rookies = p.players.filter((pl) => pl.rookie)
  const thin = p.players.filter((pl) => isSmall(pl.played))
  const items: Line[] = []
  if (p.event)
    items.push({ lead: `Lineup from ${p.event}.`, rest: "The team's latest game in this window." })
  if (rookies.length > 0)
    items.push({
      lead: `${rookies.map((r) => r.name).join(', ')} ${rookies.length > 1 ? 'are' : 'is'} new to pro.`,
      rest: 'Little history to scout: expect picks outside the shown pool.',
    })
  if (thin.length > 0)
    items.push({
      lead: `Few games on ${thin.map((t) => t.name).join(', ')}.`,
      rest: <>Their pools below rest on fewer than 8 games; no verdict from them.</>,
    })
  return items
}

export function Body({ players: p }: { players: PlayersOut }) {
  const { pick: asked, setPick: setAsked } = usePick('player')
  const found = p.players.find((x) => x.name === asked)
  const open = asked ? found : p.players[0]
  const team = useTeamName()
  const at = useArrival<HTMLDivElement>(asked, 'start')
  const [line, ...more] = verdict(p)
  return (
    <>
      <Verdict line={line} more={more} />
      <div ref={at} className="mt-(--g) grid scroll-mt-36 grid-cols-[minmax(0,1fr)] gap-3">
        <PickTiles
          beside
          label="Players"
          value={open?.name}
          onPick={setAsked}
          tiles={p.players.map((pl) => ({
            key: pl.name,
            name: pl.name,
            image: pl.champions[0] && <ChampionIcon name={pl.champions[0].champion} size={72} />,
            note: (
              <>
                {capitalise(pl.role ?? 'player')}
                <br />
                {xOfN(pl.played)}
              </>
            ),
          }))}
        />
        {open && <PlayerCard key={open.name} p={open} />}
        {asked && !found && (
          <EmptyState
            what={`${asked} is not in this lineup`}
            why={`This page shows who played the latest game of ${team} with these filters.`}
          />
        )}
      </div>
      {p.also_played.length > 0 && (
        <p className="mt-3 text-label text-faint">
          Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
        </p>
      )}
    </>
  )
}
