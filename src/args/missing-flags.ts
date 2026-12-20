import { usageError } from '../output/output'

export const reportMissingFlags = (values: Record<string, unknown>): void => {
  const missing = Object.entries(values).filter(([, value]) => !value).map(([flag]) => `--${flag}`)

  usageError(`Missing required ${missing.length === 1 ? 'field' : 'fields'}: ${missing.join(', ')}`)
  process.exitCode = 1
}
