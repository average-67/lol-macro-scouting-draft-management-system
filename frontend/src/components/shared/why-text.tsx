import type { Why, WhyCode } from '@/api/generated'
import { RateText } from '../legacy/rate'

/** Each reason code in words, with its count. */
export function WhyText({ w }: { w: Why }) {
  const phase = w.phase ? `phase ${w.phase}` : 'any phase'
  const text: Record<WhyCode, string> = {
    player_plays: `${w.subject} plays it:`,
    enemy_answers: `Teams pick it into ${w.subject}:`,
    pair_with: `Picked beside ${w.subject}:`,
    team_picks_phase: `This team picks it in ${phase}:`,
    team_bans_phase: `This team bans it in ${phase}:`,
    league_picks_role: 'The league picks it in this role:',
    league_bans_phase: `The league bans it in ${phase}:`,
    banned_against_opponent: 'Teams ban it against the other team in phase 1:',
    team_banned_versus: 'This team bans it against this opponent in phase 1:',
    team_banned_series: 'This team banned it earlier in the series',
    most_played: "One of this team's most played picks",
    lane_edge: `Lane gold at 15:00 against ${w.subject}: ${w.edge_gold && w.edge_gold > 0 ? '+' : ''}${w.edge_gold}${w.n ? `, from ${w.n} meetings` : ''}`,
  }
  return (
    <>
      {text[w.code]} {w.rate && <RateText rate={w.rate} />}
    </>
  )
}
