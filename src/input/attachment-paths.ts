import { stat } from 'node:fs/promises'

import { nonEmptyEntries } from '../args/list-flag'

type FlagValue = readonly string[] | undefined

interface FileEntryRules {
  resolves: (candidate: string) => boolean | Promise<boolean>
  complete?: (candidate: string) => boolean
}

export const isExistingFile = async (path: string): Promise<boolean> => {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

const candidateAt = (parts: readonly string[], start: number, end: number): string => parts.slice(start, end).join(',').trim()

const entryEnd = async (parts: readonly string[], start: number, rules: FileEntryRules): Promise<number> => {
  for (let end = parts.length; end > start + 1; end--) {
    if (await rules.resolves(candidateAt(parts, start, end))) {
      return end
    }
  }

  for (let end = start + 1; end <= parts.length && rules.complete; end++) {
    if (rules.complete(candidateAt(parts, start, end))) {
      return end
    }
  }

  return start + 1
}

export const splitFileEntries = async (flag: string, value: FlagValue, rules: FileEntryRules): Promise<string[]> => {
  const entries: string[] = []

  for (const occurrence of value ?? []) {
    if (await rules.resolves(occurrence)) {
      entries.push(occurrence)

      continue
    }

    const parts = occurrence.split(',')

    nonEmptyEntries(flag, parts)

    for (let start = 0; start < parts.length;) {
      const end = await entryEnd(parts, start, rules)

      entries.push(candidateAt(parts, start, end))
      start = end
    }
  }

  return entries
}

export const attachmentPaths = (value: FlagValue): Promise<string[]> => splitFileEntries('attach', value, { resolves: isExistingFile })
