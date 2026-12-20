import { CliError } from '../lib/cli-error'

export const nonEmptyEntries = (flag: string, entries: readonly string[]): string[] => {
  const trimmed = entries.map(entry => entry.trim())

  if (trimmed.includes('')) {
    throw new CliError('USAGE_ERROR', `--${flag} contains an empty entry`)
  }

  return trimmed
}

export const listEntries = (flag: string, occurrences: readonly string[]): string[] =>
  nonEmptyEntries(flag, occurrences.join(',').split(','))

export const clearableListEntries = (flag: string, occurrences: readonly string[]): string[] =>
  occurrences.join(',').trim() === '' ? [] : listEntries(flag, occurrences)
