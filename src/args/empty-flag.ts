import { usageError } from '../output/output'

const isEmpty = (value: unknown): boolean => {
  if (Array.isArray(value)) {
    return value.some(isEmpty)
  }

  return typeof value === 'string' && value.trim() === ''
}

export const rejectEmptyFlags = (args: Readonly<Record<string, unknown>>, flags: readonly string[]): boolean => {
  const empty = flags.find((flag) => isEmpty(args[flag]))

  if (empty === undefined) {
    return false
  }

  usageError(`--${empty} must not be empty`)
  process.exitCode = 1

  return true
}

export const rejectEmptyOperand = (value: string | undefined, label: string): boolean => {
  if (!isEmpty(value)) {
    return false
  }

  usageError(`${label} must not be empty`)
  process.exitCode = 1

  return true
}
