import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Block, KpiStrip, Seg, Verdict } from '@/components/shared/layout'

const classes = (el: Element) => [...el.classList]

const shown = (text: string) => {
  const el = screen.getByText(text)
  expect(el.closest('.sr-only')).toBeNull()
  return el
}

describe('KpiStrip', () => {
  it('takes one column per tile from 1024', () => {
    const { container } = render(<KpiStrip>tiles</KpiStrip>)
    const strip = classes(container.firstElementChild!)
    expect(strip).toEqual(expect.arrayContaining(['lg:grid-flow-col', 'lg:auto-cols-fr']))
    expect(strip).not.toContain('lg:grid-cols-4')
  })
})

describe('Seg', () => {
  const options = [
    ['bo1', 'Best of 1'],
    ['bo3', 'Best of 3'],
  ] as const

  it('marks the chosen option pressed and filled', () => {
    render(<Seg label="Series" value="bo3" options={options} onChange={() => {}} />)
    const chosen = screen.getByRole('button', { name: 'Best of 3' })
    expect(chosen.getAttribute('aria-pressed')).toBe('true')
    expect(classes(chosen)).toEqual(
      expect.arrayContaining(['bg-primary', 'border-primary', 'text-primary-foreground']),
    )
    const other = screen.getByRole('button', { name: 'Best of 1' })
    expect(other.getAttribute('aria-pressed')).toBe('false')
    expect(classes(other)).toEqual(
      expect.arrayContaining(['border-input', 'text-muted-foreground']),
    )
    expect(other.className).not.toMatch(/outline-offset/)
  })

  it('dims the group and points at the reason when disabled', () => {
    render(
      <Seg
        label="Series"
        value="bo1"
        options={options}
        onChange={() => {}}
        disabled
        describedBy="why"
      />,
    )
    const group = screen.getByRole('group', { name: 'Series' })
    expect(classes(group)).toContain('opacity-60')
    expect(group.getAttribute('aria-describedby')).toBe('why')
    expect(screen.getByRole('button', { name: 'Best of 3' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Block', () => {
  it('shows its sub as text, with no Hint button', () => {
    render(
      <Block title="How they start" sub="Blue side, 12 games" attn="repeat">
        body
      </Block>,
    )
    expect(classes(shown('Blue side, 12 games'))).toEqual(
      expect.arrayContaining(['text-label', 'text-faint']),
    )
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('heading', { name: 'How they start' }).tagName).toBe('H2')
    expect(screen.getByText('body').closest('section')?.getAttribute('data-attn')).toBe('repeat')
  })

  it('renders without a title and then has no body margin', () => {
    render(<Block>body</Block>)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.getByText('body').className).not.toMatch(/\bmt-/)
  })
})

describe('Verdict', () => {
  it('says there is no clear pattern by default, in the foreground colour', () => {
    const { container } = render(<Verdict lines={[]} />)
    const empty = classes(shown('No clear pattern in this window.'))
    expect(empty).toContain('font-semibold')
    expect(empty).not.toContain('text-muted-foreground')
    expect(container.querySelector('[data-attn="verdict"]')).not.toBeNull()
  })

  it('shows every line it gets and takes its own attn', () => {
    const lines = ['one', 'two', 'three', 'four'].map((lead) => ({ lead }))
    const { container } = render(<Verdict lines={lines} attn="answer" />)
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(container.querySelector('[data-attn="answer"]')).not.toBeNull()
    expect(container.querySelector('[data-attn="verdict"]')).toBeNull()
  })
})
