import { useDraftHabits } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Section } from '@/components/shared/section'
import { fearlessSentence, FearlessStrip } from './draft-calls'

export function FearlessHistory({
  team,
  name,
  window,
}: {
  team: string
  name: string
  window?: string
}) {
  const q = useDraftHabits(team, { window })
  const rows = q.data?.status === 200 ? (q.data.data.fearless?.champions ?? []) : []
  if (rows.length === 0) return null
  return (
    <Section
      title="How does their draft shift in Fearless game 1 to 5?"
      sub={`${name}'s past series: picked or banned in that game of a series, out of their games where it was still open`}
    >
      <Block>
        <p className="mb-3 text-muted-foreground">{fearlessSentence(rows)}</p>
        <FearlessStrip rows={rows.slice(0, 5)} />
      </Block>
    </Section>
  )
}
