import { CliError } from '../lib/cli-error'
import { parseJson } from '../lib/exact-json'

export type JsonObject = Record<string, unknown>

export const isJsonObject = (value: unknown): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const assertJsonObject = (
  value: unknown,
  description: string
): JsonObject => {
  if (!isJsonObject(value)) {
    throw new CliError('VALIDATION_ERROR', `${description} must be a JSON object`)
  }

  return value
}

export const parseJsonObjectFlag = (value: string, flag: string): JsonObject => {
  let parsed: unknown

  try {
    parsed = parseJson(value)
  } catch {
    throw new CliError('VALIDATION_ERROR', `Invalid ${flag}. Use a JSON object.`)
  }

  return assertJsonObject(parsed, flag)
}

export const assertOnlyKeys = (
  value: JsonObject,
  keys: readonly string[],
  description: string
): void => {
  const allowed = new Set(keys)
  const unsupported = Object.keys(value).filter(key => !allowed.has(key))

  if (unsupported.length > 0) {
    throw new CliError('VALIDATION_ERROR', `${description} contains ${unsupported.length === 1 ? 'an unsupported field' : 'unsupported fields'}: ${unsupported.join(', ')}`)
  }
}
