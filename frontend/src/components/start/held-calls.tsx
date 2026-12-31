import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import type { AccuracyKind, Flag, Player } from '@/api/generated'
import { useChampions, useFlags, usePlayers } from '@/api/generated'
import { type Call, CallCards, type CallPage, pictured } from '@/components/shared/cards/call-cards'
import { rankPos } from '@/components/players/trait-list'
import { Holds } from '@/components/shared/cards/holds'
import { Block, Note } from '@/components/shared/layout/block'
import { Skeleton } from '@/components/ui/skeleton'
import { stripes } from './stripes'
import { useAccuracyTable } from '@/hooks/data/use-accuracy'
import { sliceOf, splashOf } from '@/lib/game/head-art'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { sampleOf } from '@/lib/stats/tip-cards'
import {
  fieldOf,
  flagGap,
  flagLabel,
  flagLeague,
  flagValue,
  heldFlags,
  isEarly,
  type PlayerCall,
  playerCalls,
} from '@/lib/text/flags'

const GAP = 0.03
const TOLD = new Set<AccuracyKind>(['gd15', 'after_loss_first_pick', 'trait_gold_diff_15'])

const NOTE: Partial<Record<AccuracyKind, string>> = {
  vision: 'All five players',
  wards_cleared: 'All five players',
}

const teamCall = (f: Flag, icons: string[], page: CallPage): Call => {
  const league = flagLeague(f)
  return {
    id: f.kind,
    page,
    ...stripes(icons),
    title: flagLabel(f),
    note: NOTE[f.kind],
    value: flagValue(f),
    few: f.value === null && isSmall(f),
    league: league && `league ${league.text}`,
    leagueCount: sampleOf(f.league, 'games'),
    versus: league?.versus,
    sample: xOfN(f),
    test: <Holds kind={f.kind} />,
  }
}

const standing = (icon: string) => ({
  ...pictured(splashOf(icon)),
  art: (
    <img
      src={sliceOf(icon)}
      alt=""
      className="turn lean absolute top-6 left-1/2 w-[46%] max-w-44 -translate-x-1/2 rounded-md ring-1 ring-white/25 [--by:4deg] [--turn:-5deg]"
    />
  ),
})

const playerCall = (
  { flag, trait }: PlayerCall,
  icon: string | undefined,
  page: CallPage,
): Call => {
  const role = flagLeague(flag)
  const label = flagLabel({ ...flag, subject: null })
  return {
    id: `${flag.kind}${flag.subject}`,
    page,
    ...(icon ? standing(icon) : {}),
    title: flag.subject ?? '',
    mark: <PlayerFlag handle={flag.subject} />,
    note: trait ? (
      <>
        {label}
        <span className="ml-2 whitespace-nowrap">
          #<span className="text-body leading-none font-semibold">{trait.rank}</span>/
          {fieldOf(trait)}
        </span>
      </>
    ) : (
      label
    ),
    value: flagValue(flag),
    league: role && `league ${role.text}`,
    leagueCount: sampleOf(flag.league, 'games'),
    versus: role?.versus,
    place: trait && rankPos(trait),
    sample: xOfN(flag),
    test: <Holds kind={flag.kind} />,
  }
}

type HeldCallsProps = { team: string; window: string; cut?: boolean }

export function HeldCalls({ team, window, cut }: HeldCallsProps) {
  const flags = useFlags(team, { window })
  const lineup = usePlayers(team, { window })
  const champions = ok(useChampions({ query: { staleTime: Infinity } }).data)
  const table = useAccuracyTable()
  if (flags.isPending || lineup.isPending || table.q.isPending)
    return <Skeleton role="status" aria-label="Loading" className="h-272 @xl:h-115" />
  const held = heldFlags(ok(flags.data)?.flags, table.data?.rows).filter(
    (f) => flagGap(f) >= GAP && !TOLD.has(f.kind),
  )
  const players = ok(lineup.data)?.players ?? []
  const own = held.filter((f) => f.subject)
  const iconOf = (p: Player | undefined, nth: number) => {
    const played = p?.champions[nth] ?? p?.champions[0]
    return champions?.find((c) => c.name === played?.champion)?.icon
  }
  const cards = (list: Flag[], nth: number) =>
    playerCalls(list, players).map((c) =>
      playerCall(
        c,
        iconOf(c.player, nth),
        teamTarget(team, 'players', { window, player: c.flag.subject }),
      ),
    )
  const groups = [
    {
      name: 'Team',
      calls: held
        .filter((f) => !f.subject)
        .toSorted((a, b) => flagGap(b) - flagGap(a))
        .map((f, nth) =>
          teamCall(
            f,
            players.flatMap((p) => iconOf(p, nth) ?? []),
            teamTarget(team, 'objectives', { window }),
          ),
        ),
    },
    { name: 'Early game', calls: cards(own.filter(isEarly), 0) },
    {
      name: 'Damage and vision',
      calls: cards(
        own.filter((f) => !isEarly(f)),
        1,
      ),
    },
  ]
  const none = groups.every((g) => g.calls.length === 0)
  return (
    <Block
      mark="sword"
      title="Where do they differ from the league?"
      lead="Only what kept coming back in later games."
      aside={cut && 'Both sides, every game of a series'}
      sub="Only calls that beat a plain guess on later games. A line on the bar is the league."
    >
      {none ? (
        <Note>Nothing they do differs from the league and kept coming back.</Note>
      ) : (
        <CallCards groups={groups} />
      )}
    </Block>
  )
}
