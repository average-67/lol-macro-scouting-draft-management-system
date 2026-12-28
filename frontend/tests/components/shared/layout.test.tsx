import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Seg } from '@/components/shared/layout'
import { VerdictLines } from '@/components/shared/verdict-lines'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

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
