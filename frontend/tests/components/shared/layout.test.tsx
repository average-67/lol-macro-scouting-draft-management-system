import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Seg } from '@/components/shared/layout'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { KpiStrip } from '@/components/shared/viz'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

describe('KpiStrip', () => {
  it('takes one column per tile from 1024', () => {
    const { container } = render(<KpiStrip>tiles</KpiStrip>)
    expect([...container.firstElementChild!.classList]).toEqual(
      expect.arrayContaining(['lg:grid-flow-col', 'lg:auto-cols-fr']),
    )
  })
})

describe('Seg', () => {
  it('is locked by a disabled fieldset around it', () => {
    const onChange = vi.fn()
    render(
      <fieldset disabled>
        <Seg
          label="Series"
          value="bo1"
          options={[
            ['bo1', 'Best of 1'],
            ['bo3', 'Best of 3'],
          ]}
          onChange={onChange}
        />
      </fieldset>,
    )
    screen.getByRole('button', { name: 'Best of 3' }).click()
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('VerdictLines', () => {
  it('says there is no clear pattern when it gets no line', () => {
    render(<VerdictLines lines={[]} />)
    expect(screen.getByText('No clear pattern in this window.')).toBeTruthy()
  })

  it('shows every line it gets', () => {
    render(<VerdictLines lines={['one', 'two', 'three'].map((lead) => ({ lead, rest: '' }))} />)
    for (const lead of ['one', 'two', 'three']) expect(screen.getByText(lead)).toBeTruthy()
  })
})
