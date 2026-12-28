import type { PlayersOut } from '@/api/generated'
import { PlayerCard } from '@/components/players/player-card'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { Line } from '@/components/shared/layout'
import { PickChip } from '@/components/shared/pick-chip'
import { PickTiles } from '@/components/shared/pick-tiles'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { usePick } from '@/hooks/use-pick'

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
  const open = p.players.find((x) => x.name === asked) ?? p.players[0]
  return (
    <>
      <VerdictLines lines={verdict(p)} />
      <div className="mt-(--g) grid gap-3">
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
        <PickChip />
        {open && <PlayerCard key={open.name} p={open} />}
      </div>
      {p.also_played.length > 0 && (
        <p className="mt-3 text-label text-faint">
          Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
        </p>
      )}
    </>
  )
}
