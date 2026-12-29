import type { ReactNode } from 'react'
import type { Option, Why, WhyCode } from '@/api/generated'
import { gamesLine, tip } from '@/lib/stats/tip'
import { ChampionName, PlayerName } from './names'
import { Share as ShareText } from './share'

function reason(w: Why, subject: ReactNode = w.subject) {
  const phase = w.phase ? `phase ${w.phase}` : 'any phase'
  const named = (before: string, after: string) =>
    typeof subject === 'string' ? (
      `${before}${subject}${after}`
    ) : (
      <>
        {before}
        {subject}
        {after}
      </>
    )
  const text: Record<WhyCode, ReactNode> = {
    player_plays: named('', ' plays it:'),
    enemy_answers: named('Teams pick it into ', ':'),
    pair_with: named('Picked beside ', ':'),
    team_picks_phase: `This team picks it in ${phase}:`,
    team_bans_phase: `This team bans it in ${phase}:`,
    league_picks_role: 'The league picks it in this role:',
    league_bans_phase: `The league bans it in ${phase}:`,
    banned_against_opponent: 'Teams ban it against the other team in phase 1:',
    team_banned_versus: 'This team bans it against this opponent in phase 1:',
    in_player_pool: named('', ' plays it:'),
    banned_against_us: 'Banned against this team in phase 1:',
    league_priority: `The league bans it in ${phase}:`,
    team_banned_series: 'This team banned it earlier in the series',
  }
  return text[w.code]
}

export type Teams = { of: string; vs: string }

type SubjectProps = { code: WhyCode; name: string; teams: Teams }

function Subject({ code, name, teams }: SubjectProps) {
  if (code === 'player_plays') return <PlayerName name={name} of={teams.of} />
  if (code === 'in_player_pool') return <PlayerName name={name} of={teams.vs} />
  return <ChampionName name={name} of={code === 'pair_with' ? teams.of : teams.vs} />
}

type WhyTextProps = { w: Why; teams?: Teams }

/** Each reason code in words, with its count. */
export const WhyText = ({ w, teams }: WhyTextProps) => (
  <>
    {reason(
      w,
      teams && w.subject ? <Subject code={w.code} name={w.subject} teams={teams} /> : undefined,
    )}{' '}
    {w.rate && <ShareText share={w.rate} unit="games" percent />}
  </>
)

/** Every reason for a suggested champion, for its tooltip. */
export const whyTip = (o: Pick<Option, 'champion' | 'why'>) =>
  tip(o.champion, ...o.why.map((w) => `${reason(w)}${w.rate ? ` ${gamesLine(w.rate)}` : ''}`))
