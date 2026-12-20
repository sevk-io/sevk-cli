import { parseNumericFlag } from './numeric-flag'

export const parseIntegerFlag = (
  value: string,
  flag: string,
  minimum: number,
  maximum: number
): number => parseNumericFlag(flag, value, {
  integer: true,
  minimum,
  maximum,
  invalid: `Invalid ${flag} value "${value}". Expected an integer from ${minimum} to ${maximum}.`
})
