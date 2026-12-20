import { CliError } from '../lib/cli-error'

const PRINTABLE_ASCII = /^[\x20-\x7e]+$/

export type IdempotencyHeader = {
  'Idempotency-Key': string
}

export const idempotencyHeader = (value: unknown): IdempotencyHeader | undefined => {
  if (value === undefined) return undefined
  const key = String(value)
  if (key.length < 1 || key.length > 255) {
    throw new CliError('VALIDATION_ERROR', 'Idempotency key must be between 1 and 255 characters')
  }
  if (!PRINTABLE_ASCII.test(key)) {
    throw new CliError('VALIDATION_ERROR', 'Idempotency key must contain printable ASCII characters only')
  }
  return { 'Idempotency-Key': key }
}
