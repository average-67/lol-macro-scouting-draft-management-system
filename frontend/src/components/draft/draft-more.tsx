import { useState } from 'react'
import type { Board, Ledger } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { isFinished, type Side } from '@/lib/draft/series'
import type { useSeries } from '@/hooks/use-series'
import { AllOptions } from './all-options'
import { SeriesPools } from './fearless-pool'
import { LaneAnswers } from './ledger'
import { SeriesStart } from './series-card'
import { SampleNote } from './series-controls'
import { WinSteps } from './win-chance'

type DraftMoreProps = {
  s: ReturnType<typeof useSeries>
  us: string
  side: Side
  name: (slug: string) => string
}

const views = (b: Board | undefined, l: Ledger | undefined, open: boolean) =>
  [
    b && open && (['options', 'Every option'] as const),
    b?.win && (['win', 'Win chance'] as const),
    l && (['series', 'Series so far'] as const),
    l && l.pool_by_game.length > 0 && (['pools', 'Comfort picks'] as const),
    l && l.answers_left.length > 0 && (['answers', 'Lane answers'] as const),
  ].filter((v) => !!v)

/** What stands behind the board, one view at a time. */
export function DraftMore({ s, us, side, name }: DraftMoreProps) {
  const [asked, setAsked] = useState<string>('options')
  const b = s.board
  const l = s.ledger
  const options = views(b, l, s.live && !isFinished(s.current))
  if (options.length === 0) return null
  const view = options.find(([v]) => v === asked)?.[0] ?? options[0][0]
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title="What is behind the board?"
      lead="Every option, the win chance, the series, the pools and the lane answers."
      sub="The same data the board uses, for the step you are on."
      aside={
        <span className="ml-auto">
          <Seg label="Show" value={view} options={options} onChange={setAsked} />
        </span>
      }
    >
      {view === 'options' && b && <AllOptions b={b} us={us} onAdd={s.add} />}
      {view === 'win' && b?.win && <WinSteps win={b.win} side={side} name={name} />}
      {view === 'series' && l && (
        <>
          <SeriesStart l={l} name={name} />
          <div className="mt-3">
            <SampleNote w={b?.window} />
          </div>
        </>
      )}
      {view === 'pools' && l && <SeriesPools l={l} name={name} />}
      {view === 'answers' && l && <LaneAnswers l={l} name={name} />}
    </Block>
  )
}
