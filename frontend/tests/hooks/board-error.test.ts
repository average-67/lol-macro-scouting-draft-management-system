import { describe, expect, it } from 'vitest'
import { boardError } from '@/hooks/data/use-series'

describe('boardError', () => {
  it('is empty before an answer and after a 200', () => {
    expect(boardError({ isError: false })).toBeUndefined()
    expect(boardError({ isError: false, data: { status: 200, data: {} } })).toBeUndefined()
  })

  it('keeps the code of a refused step', () => {
    expect(
      boardError({ isError: false, data: { status: 422, data: { code: 'wrong_turn' } } }),
    ).toBe('wrong_turn')
  })

  it('maps a 5xx with no code to failed', () => {
    expect(boardError({ isError: false, data: { status: 500, data: { detail: 'boom' } } })).toBe(
      'failed',
    )
    expect(boardError({ isError: false, data: { status: 502, data: {} } })).toBe('failed')
  })

  it('maps a request that threw to failed', () => {
    expect(boardError({ isError: true })).toBe('failed')
  })
})
