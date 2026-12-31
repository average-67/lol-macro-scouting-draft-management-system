import type { MatchupOut } from '@/api/generated'
import { useForecastRoute, useHabits, useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { HistoryList } from '@/components/history/history-list'
import { BanImpact } from '@/components/shared/cards/ban-impact'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Block } from '@/components/shared/layout/block'
import { Holds } from '@/components/shared/cards/holds'
import { usePlan } from '@/components/start/answer'
import { Skeleton } from '@/components/ui/skeleton'
import { BANS_FIRST } from '@/lib/nav/nav'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { LinesBlock } from './lines-block'
import { BanTile, MatchupHero, ReadyTile, type Slugs } from './matchup-answer'
import { ComfortPools, Meetings, Options } from './matchup-blocks'
import { SideByGame } from './side-by-game'

type BodyProps = {
  m: MatchupOut
  team: string
  opponent: string
  slugs: Slugs
  window: string
  gone: string[]
}

export function MatchupBody({ m, team, opponent, slugs, window, gone }: BodyProps) {
  const marked = gone.length ? gone : undefined
  const preview = useForecastRoute(
    slugs.team,
    { opponent: slugs.opponent, gone: marked },
    undefined,
  )
  const pv = ok(preview.data)
  const habits = useHabits(slugs.opponent, { window })
  const theirs = ok(habits.data)
  const against = ok(
    useLines(slugs.team, {
      opponent: slugs.opponent,
      window,
      gone: marked,
    }).data,
  )
  const plan = usePlan(slugs.team, slugs.opponent, window, marked)
  const beside = plan && [plan.ban, plan.ready ?? plan.next].filter(Boolean).length
  const met = !against || against.protect.length + against.target.length > 0
  const acting = { of: slugs.team, vs: slugs.opponent }
  const latest = window === WindowKind.all ? undefined : 'Latest drafts'
  return (
    <Bento page="matchup">
      <Tile id="answer" span={beside === 0 ? 12 : 8} tall narrow="row">
        <MatchupHero m={m} team={team} opponent={opponent} slugs={slugs} theirs={theirs} />
      </Tile>
      {!plan && (
        <Tile id="ban" span={4} tall>
          <Skeleton role="status" aria-label="Loading" className="min-h-40" />
        </Tile>
      )}
      {plan?.ban && (
        <Tile id="ban" span={4} tall={beside === 1}>
          <BanTile plan={plan} slugs={slugs} />
        </Tile>
      )}
      {plan && (plan.ready || plan.next) && (
        <Tile id="ready" span={4} tall={beside === 1}>
          <ReadyTile plan={plan} slugs={slugs} />
        </Tile>
      )}
      <Tile id="bans" span={6}>
        <Block
          mark="ban"
          title={`Likely ${team} first bans`}
          test={<Holds kind="ban_in_list" />}
          aside={latest}
          lead="Likeliest first, each with its reasons."
          sub="Bans at the first step, from their latest drafts, not the chosen window."
        >
          <div id={BANS_FIRST} className="scroll-mt-52" />
          <Options
            options={pv?.bans}
            pending={preview.isPending}
            res={preview.data}
            teams={acting}
          />
        </Block>
      </Tile>
      <Tile id="picks" span={6}>
        <Block
          mark="crown"
          title={`Likely ${team} first picks`}
          test={<Holds kind="pick_first" />}
          aside={latest}
          lead="Likeliest first, each with its reasons."
          sub="First picks over all five roles, from their latest drafts, not the chosen window."
        >
          <Options
            options={pv?.first_picks}
            pending={preview.isPending}
            res={preview.data}
            teams={acting}
          />
        </Block>
      </Tile>
      {(met ? (['protect', 'target'] as const) : []).map((side) => (
        <Tile key={side} id={side} span={6}>
          <LinesBlock
            side={side}
            slugs={slugs}
            names={{ team, opponent }}
            window={window}
            gone={gone}
          />
        </Tile>
      ))}
      <Tile id="impact" span={8}>
        <BanImpact
          champions={theirs?.champions}
          of={slugs.opponent}
          name={opponent}
          waiting={
            habits.isPending ? (
              <Skeleton role="status" className="h-24" aria-label="Loading" />
            ) : (
              <FailedNote res={habits.data} />
            )
          }
        />
      </Tile>
      <Tile id="sides" span={4}>
        <SideByGame m={m} opponent={opponent} />
      </Tile>
      <Tile id="pools" span={12}>
        <ComfortPools m={m} team={team} opponent={opponent} slugs={slugs} gone={!!marked} />
      </Tile>
      {m.head_to_head && (
        <Tile id="meetings" span={12}>
          <Meetings h={m.head_to_head} team={team} opponent={opponent} slugs={slugs} />
        </Tile>
      )}
      <Tile id="history" span={12}>
        <HistoryList
          team={slugs.team}
          window={window}
          opponent={slugs.opponent}
          title="Past meetings"
        />
      </Tile>
    </Bento>
  )
}
