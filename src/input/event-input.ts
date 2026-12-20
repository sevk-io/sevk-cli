import { CliError } from '../lib/cli-error'
import {
  EVENT_DATA_TYPES,
  type EventDataType,
  type EventSchema
} from '../output/event-definition'
import {
  isJsonObject,
  type JsonObject,
  parseJsonObjectFlag
} from './json-input'

export interface EventBatchBody {
  events: Array<{
    name: string
    contactId?: string
    email?: string
    externalId?: string
    data?: JsonObject
    contactData?: JsonObject
    occurredAt?: string
    backfill?: boolean
  }>
}

type EventBodyArgs = {
  name: string
  'contact-id'?: string
  email?: string
  'external-id'?: string
  data?: string
  'contact-data'?: string
  'occurred-at'?: string
  backfill?: boolean
}

const isEventDataType = (value: unknown): value is EventDataType =>
  EVENT_DATA_TYPES.some(type => type === value)

export const parseEventSchemaFlag = (value: string, flag: string): EventSchema | null => {
  let parsed: unknown

  try {
    parsed = JSON.parse(value)
  } catch {
    throw new CliError('VALIDATION_ERROR', `Invalid ${flag}. Use a JSON object or null.`)
  }

  if (parsed === null) {
    return null
  }

  if (!isJsonObject(parsed)) {
    throw new CliError('VALIDATION_ERROR', `Invalid ${flag}. Use a JSON object or null.`)
  }

  const schema: EventSchema = {}

  for (const [key, type] of Object.entries(parsed)) {
    if (!isEventDataType(type)) {
      throw new CliError('VALIDATION_ERROR', `Invalid ${flag}: ${key} must be one of ${EVENT_DATA_TYPES.join(', ')}`)
    }

    schema[key] = type
  }

  return schema
}

const NON_EMPTY_FLAGS = ['contact-id', 'email', 'external-id', 'data', 'contact-data', 'occurred-at'] as const

export const eventBody = (args: EventBodyArgs): EventBatchBody['events'][number] => {
  const empty = NON_EMPTY_FLAGS.find(flag => args[flag]?.trim() === '')

  if (empty !== undefined) {
    throw new CliError('USAGE_ERROR', `--${empty} must not be empty`)
  }

  const body: EventBatchBody['events'][number] = { name: args.name }

  if (args['contact-id'] !== undefined) {
    body.contactId = args['contact-id']
  }

  if (args.email !== undefined) {
    body.email = args.email
  }

  if (args['external-id'] !== undefined) {
    body.externalId = args['external-id']
  }

  if (args.data !== undefined) {
    body.data = parseJsonObjectFlag(args.data, '--data')
  }

  if (args['contact-data'] !== undefined) {
    body.contactData = parseJsonObjectFlag(args['contact-data'], '--contact-data')
  }

  if (args['occurred-at'] !== undefined) {
    body.occurredAt = args['occurred-at']
  }

  if (args.backfill !== undefined) {
    body.backfill = args.backfill
  }

  return body
}
