import { usageError } from '../output/output'

const flagList = (flags: readonly string[]): string => {
  const named = flags.map((flag) => `--${flag}`)

  return named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} or ${named.at(-1)}`
}

export const rejectEmptyUpdate = (
  body: object,
  flags: readonly string[],
  requestOptions: readonly string[] = []
): boolean => {
  const carriesField = Object.entries(body).some(([key, value]) => value !== undefined && !requestOptions.includes(key))

  if (carriesField) {
    return false
  }

  usageError(`Nothing to update. Use ${flagList(flags)}.`)
  process.exitCode = 1

  return true
}
