import { usageError } from '../output/output'

export const rejectConflictingFlags = (args: Readonly<Record<string, unknown>>, flags: readonly string[]): boolean => {
  const given = flags.filter((flag) => args[flag] !== undefined)

  if (given.length < 2) {
    return false
  }

  usageError(`${given.map((flag) => `--${flag}`).join(' and ')} cannot be combined, pass only one`)
  process.exitCode = 1

  return true
}
