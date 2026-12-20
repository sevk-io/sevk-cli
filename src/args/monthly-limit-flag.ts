import { parseNumericFlag } from './numeric-flag'

export const parseMonthlyLimit = (value: string): number | null => value.trim().toLowerCase() === 'null'
  ? null
  : parseNumericFlag('--monthly-email-limit', value, {
    integer: true,
    minimum: 0,
    exclusiveMinimum: true,
    invalid: 'Invalid --monthly-email-limit. Use a positive integer or "null".'
  })
