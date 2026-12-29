import { Link } from '@tanstack/react-router'
import { useObjectives } from '@/api/generated'
import { Status } from '@/components/page-head/page-head'
import { FIRST, markOf } from '@/components/objectives/objective-data'
import { Glyph } from '@/components/shared/glyph'
import { Block } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'
import { useDetail } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { ok } from '@/lib/query/api'

const PAGES = [
  ['/teams/$team/objectives', 'Objectives'],
  ['/teams/$team/maps', 'Vision and fights'],
  ['/teams/$team/jungle', 'Jungle'],
] as const

const art = (name?: GlyphName) =>
  name && <Glyph name={name} className="size-6 shrink-0 text-brand" />

type EarlyGameProps = { team: string; name: string; window?: string }

export function EarlyGame(props: EarlyGameProps) {
  return useDetail(props.team) ? <Early {...props} /> : null
}

function Early({ team, name, window }: EarlyGameProps) {
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  if (!o) return <Status pending={q.isPending} res={q.data} />
  const wards = o.vision_before?.find((v) => v.objective === 'dragon')
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title={`What does ${name} do early?`}
      lead=""
      sub=""
      aside={
        <p className="ml-auto flex flex-wrap gap-x-4 text-label">
          {PAGES.map(([to, label]) => (
            <Link key={to} to={to} params={{ team }} search={{ window }} className="go">
              {label}
            </Link>
          ))}
        </p>
      }
    >
      <Stats label={`What ${name} does early`}>
        {o.jungle && (
          <Stat
            label="Jungler starts top side"
            share={o.jungle.team}
            note="This season, a record"
            art={art('camp')}
          />
        )}
        {o.first_takes.map((s) => (
          <Stat
            key={s.first}
            label={`First ${FIRST[s.first]}`}
            share={s.took}
            league={s.league ? 100 * s.league.share : undefined}
            art={art(markOf(s.first))}
          />
        ))}
        <Stat
          label="First turret"
          share={o.first_turret.took}
          league={o.first_turret.league ? 100 * o.first_turret.league.share : undefined}
          art={art('turret')}
        />
        {wards && (
          <Stat
            label="Control ward before dragon"
            share={wards.with_ward}
            unit="dragons"
            art={art('ward')}
          />
        )}
      </Stats>
    </Block>
  )
}
