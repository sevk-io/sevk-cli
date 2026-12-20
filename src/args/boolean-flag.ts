import { CliError } from '../lib/cli-error'

const TRUE_VALUES = ['true', 'yes', 'on', '1']
const FALSE_VALUES = ['false', 'no', 'off', '0']
const INHERIT_VALUES = ['default', 'inherit', 'null', '']
const ACCEPTED = TRUE_VALUES.flatMap((value, index) => [value, FALSE_VALUES[index]])
const NULLABLE_ACCEPTED = [...ACCEPTED, ...INHERIT_VALUES.map(value => value === '' ? 'empty' : value)]

const parseBoolean = (value: unknown, flag: string, accepted: string[]): boolean | undefined => {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'boolean') return value

  const normalized = String(value).trim().toLowerCase()

  if (normalized === '') {
    throw new CliError('USAGE_ERROR', `${flag} must not be empty`)
  }

  if (TRUE_VALUES.includes(normalized)) return true
  if (FALSE_VALUES.includes(normalized)) return false

  throw new CliError('VALIDATION_ERROR', `${flag} must be one of: ${accepted.join(', ')}`)
}

export function parseBooleanFlag(value: string | boolean, flag: string): boolean
export function parseBooleanFlag(value: null | undefined, flag: string): undefined
export function parseBooleanFlag(value: unknown, flag: string): boolean | undefined
export function parseBooleanFlag(
  value: unknown,
  flag: string
): boolean | undefined {
  return parseBoolean(value, flag, ACCEPTED)
}

export const parseNullableBooleanFlag = (
  value: unknown,
  flag: string
): boolean | null | undefined => {
  if (value === undefined || value === null) return undefined

  if (INHERIT_VALUES.includes(String(value).trim().toLowerCase())) return null

  return parseBoolean(value, flag, NULLABLE_ACCEPTED)
}
