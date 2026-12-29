import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Seg } from '@/components/shared/layout'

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
