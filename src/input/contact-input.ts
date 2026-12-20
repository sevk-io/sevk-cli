import { CliError } from '../lib/cli-error'
import { parseJson } from '../lib/exact-json'
import { isJsonObject, type JsonObject } from './json-input'

interface ContactInput {
  email: string
  externalId?: string | null
  subscribed?: boolean
  data?: JsonObject | null
}

export interface CreateContactInput {
  email: string
  externalId?: string | null
  subscribed?: boolean
  data?: JsonObject
}

export interface CreateContactBatchBody {
  contacts: CreateContactInput[]
  audienceId?: string
  topicId?: string
  triggerWorkflows?: boolean
}

export interface UpdateContactBatchBody {
  contacts: ContactInput[]
  triggerWorkflows?: boolean
}

const parseDataJson = (value: string, allowNull: boolean): JsonObject | null => {
  const message = allowNull
    ? 'Invalid --data. Use a JSON object or null.'
    : 'Invalid --data. Use a JSON object.'
  let parsed: unknown

  try {
    parsed = parseJson(value)
  } catch {
    throw new CliError('VALIDATION_ERROR', message)
  }

  if (parsed === null && allowNull) {
    return null
  }

  if (!isJsonObject(parsed)) {
    throw new CliError('VALIDATION_ERROR', message)
  }

  return parsed
}

export function parseContactDataFlags(
  flags: { dataJson?: string, firstName?: string, lastName?: string },
  options: { allowNull: true }
): JsonObject | null | undefined
export function parseContactDataFlags(
  flags: { dataJson?: string, firstName?: string, lastName?: string },
  options: { allowNull: false }
): JsonObject | undefined
export function parseContactDataFlags(
  flags: { dataJson?: string, firstName?: string, lastName?: string },
  options: { allowNull: boolean }
): JsonObject | null | undefined {
  if (flags.dataJson !== undefined) {
    if (flags.firstName !== undefined || flags.lastName !== undefined) {
      throw new CliError('VALIDATION_ERROR', '--data cannot be combined with --first-name or --last-name')
    }

    return parseDataJson(flags.dataJson, options.allowNull)
  }

  const data: JsonObject = {}
  const nameValue = (value: string) => options.allowNull && value === '' ? null : value

  if (flags.firstName !== undefined) {
    data.firstName = nameValue(flags.firstName)
  }

  if (flags.lastName !== undefined) {
    data.lastName = nameValue(flags.lastName)
  }

  return Object.keys(data).length > 0 ? data : undefined
}
