import { parseWebhookEventList } from '../args/webhook-event'

type Answer = (value: string | undefined) => string | undefined

const tooLong = (value: string, maxLength: number): string | undefined =>
  [...value].length > maxLength ? `Must be at most ${maxLength} characters` : undefined

export const requiredText = (maxLength: number): Answer => value =>
  value === undefined || value.trim() === '' ? 'Required' : tooLong(value, maxLength)

export const optionalText = (maxLength: number): Answer => value => tooLong(value ?? '', maxLength)

export const webhookEventsAnswer: Answer = (value) => {
  if (value === undefined || value.trim() === '') return 'Required'

  try {
    parseWebhookEventList([value])

    return undefined
  } catch (err: unknown) {
    return err instanceof Error ? err.message : String(err)
  }
}

const CONTROL = /\p{Cc}/u
const DATA_MAX_BYTES = 16384

export const externalIdAnswer: Answer = (value) => {
  if (value === undefined || value === '') return undefined

  return [...value].length > 255 || CONTROL.test(value) ? 'externalId must be 1 to 255 characters without control characters' : undefined
}

export const contactNameAnswer = (key: string): Answer => (value) => {
  if (value === undefined || value === '') return undefined
  if (value.includes('\0')) return 'The \\u0000 character is not allowed'

  return Buffer.byteLength(JSON.stringify({ [key]: value })) > DATA_MAX_BYTES ? `data exceeds ${DATA_MAX_BYTES} bytes` : undefined
}
