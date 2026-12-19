import { expect, it } from 'vitest'
import { ErrorCode } from '@/api/generated'
import { CODES } from '@/components/errors/error-copy'

it('words every error code of the contract', () => {
  for (const code of Object.values(ErrorCode)) expect(CODES[code]?.text, code).toMatch(/\S/)
})
