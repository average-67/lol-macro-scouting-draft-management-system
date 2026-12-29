import { type HistoryStep, Side, StepKind, StepWho } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Note, SubHead } from '@/components/shared/layout'
import { TEXT } from '@/components/draft/sides'
import { ChampionName, TeamName } from '@/components/shared/names'
import type { MatchPartProps } from './part'

const OTHER = { [Side.blue]: Side.red, [Side.red]: Side.blue } as const
const KIND = { [StepKind.ban]: 'Ban', [StepKind.pick]: 'Pick' } as const

type StepTileProps = { s: HistoryStep; of: string }

function StepTile({ s, of }: StepTileProps) {
  return (
    <li className="grid content-start justify-items-center gap-1 rounded-md bg-raised px-1 py-2 text-center">
      <span className="text-caption text-muted-foreground">
        {s.step}. {KIND[s.kind]}
      </span>
      {s.champion ? (
        <>
          <ChampionIcon
            name={s.champion}
            size={40}
            banned={s.kind === StepKind.ban}
            className="rounded-md"
          />
          <span className="max-w-full text-label break-words">
            <ChampionName name={s.champion} of={of} />
          </span>
        </>
      ) : (
        <>
          <span aria-hidden className="size-10 rounded-md bg-track" />
          <span className="text-label text-muted-foreground">No ban</span>
        </>
      )}
    </li>
  )
}

type TeamStepsProps = { slug: string; side: Side; first: boolean; steps: HistoryStep[] }

function TeamSteps({ slug, side, first, steps }: TeamStepsProps) {
  return (
    <section>
      <SubHead>
        <TeamName slug={slug} />
        {' · '}
        <span className={TEXT[side]}>{side === Side.blue ? 'Blue' : 'Red'} side</span>
        {first && ' · First selection'}
      </SubHead>
      <ol className="grid grid-cols-4 gap-2 sm:grid-cols-5 xl:grid-cols-10">
        {steps.map((s) => (
          <StepTile key={s.step} s={s} of={slug} />
        ))}
      </ol>
    </section>
  )
}

export function Draft({ s, game, team }: MatchPartProps) {
  const teams = [
    { who: StepWho.team, slug: team, side: game.side, first: game.first_pick },
    { who: StepWho.opponent, slug: s.opponent, side: OTHER[game.side], first: !game.first_pick },
  ]
  return (
    <div className="grid gap-4">
      {game.steps.length === 0 ? (
        <Note>The bans and picks of this game are not in the data.</Note>
      ) : (
        teams.map(({ who, ...t }) => (
          <TeamSteps key={who} {...t} steps={game.steps.filter((x) => x.who === who)} />
        ))
      )}
      <Note>{game.patch ? `Played on patch ${game.patch}.` : 'The patch is not in the data.'}</Note>
    </div>
  )
}
