import { capitalise } from '@/lib/text/format'
import type { PlayersOut } from '@/api/generated'
import {
  AlsoPlays,
  BeforeBlock,
  PlayerHero,
  PoolBlock,
  TraitsBlock,
} from '@/components/players/player-card'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { EmptyState } from '@/components/shared/layout/section'
import { AssistGrid } from '@/components/players/assist-grid'
import { NumbersBlock } from '@/components/players/player-numbers'
import { Roster } from '@/components/players/roster'
import { useArrival } from '@/hooks/screen/use-arrival'
import { usePick } from '@/hooks/address/use-pick'
import { HeldCalls } from '@/components/players/held-calls'
import { ALL_GAMES } from '@/lib/nav/window'
import { usePageSearch, useRouteTeam, useTeamName } from '@/hooks/data/use-teams'
import { xOfN } from '@/lib/stats/shapes'
import { sideTag } from '@/lib/stats/side-tags'
import { unitCount } from '@/lib/text/units'

const TILES = 2

type SheetProps = { players: PlayersOut; open: PlayersOut['players'][number] }

function Sheet({ players: p, open }: SheetProps) {
  const team = useRouteTeam() ?? ''
  const { window = ALL_GAMES, side, game } = usePageSearch()
  const [main, ...others] = open.champions.filter((c) => c.games.count > 0)
  const also = others.slice(0, TILES)
  const rest = others.slice(TILES)
  const before = !!open.before?.length
  return (
    <Bento page="players">
      <Tile id="answer" span={also.length ? 8 : 12} tall narrow="row">
        <PlayerHero key={open.name} p={open} main={main} />
      </Tile>
      {also.map((c, i) => (
        <Tile key={c.champion} id={`champion-${i + 2}`} span={4} tall={also.length === 1}>
          <AlsoPlays c={c} tag={sideTag(c, open.champions, i)} />
        </Tile>
      ))}
      {rest.length > 0 && (
        <Tile id="pool" span={before ? 8 : 12}>
          <PoolBlock key={open.name} p={open} list={rest} />
        </Tile>
      )}
      {before && (
        <Tile id="before" span={rest.length ? 4 : 12}>
          <BeforeBlock key={open.name} p={open} />
        </Tile>
      )}
      {!!open.numbers?.length && (
        <Tile id="numbers" span={6}>
          <NumbersBlock p={open} />
        </Tile>
      )}
      {p.assists.length > 0 && (
        <Tile id="assists" span={6}>
          <AssistGrid players={p.players.map((x) => x.name)} pairs={p.assists} open={open.name} />
        </Tile>
      )}
      {!!open.traits?.length && (
        <Tile id="traits" span={12}>
          <TraitsBlock p={open} />
        </Tile>
      )}
      <Tile id="habits" span={12}>
        <HeldCalls team={team} window={window} cut={!!(side || game)} />
      </Tile>
      {p.roster.length > 0 && (
        <Tile id="roster" span={12}>
          <Roster stays={p.roster} />
        </Tile>
      )}
    </Bento>
  )
}

export function Body({ players: p }: { players: PlayersOut }) {
  const { pick: asked, setPick: setAsked } = usePick('player')
  const found = p.players.find((x) => x.name === asked)
  const open = asked ? found : p.players[0]
  const team = useTeamName()
  const at = useArrival<HTMLDivElement>(asked, 'start')
  return (
    <>
      <div ref={at} className="mt-(--g) scroll-mt-36">
        <PickTiles
          beside
          label="Players"
          value={open?.name}
          onPick={setAsked}
          tiles={p.players.map((pl) => ({
            key: pl.name,
            name: pl.name,
            tip: {
              title: pl.name,
              count: xOfN(pl.played),
              rows: pl.champions
                .slice(0, 3)
                .filter((c) => c.games.count > 0)
                .map((c) => ({
                  name: c.champion,
                  icon: <ChampionIcon name={c.champion} size={20} bare />,
                  value: unitCount(c.games.count),
                })),
            },
            image: pl.champions[0] && (
              <ChampionIcon name={pl.champions[0].champion} player={pl.name} size={72} />
            ),
            note: capitalise(pl.role ?? 'player'),
          }))}
        />
      </div>
      {asked && !found && (
        <EmptyState
          what={`${asked} is not in this lineup`}
          why={`This page shows who played the latest game of ${team} with these filters.`}
        />
      )}
      {open && <Sheet players={p} open={open} />}
      {p.also_played.length > 0 && (
        <p className="mt-3 text-label text-faint">
          Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
        </p>
      )}
    </>
  )
}
