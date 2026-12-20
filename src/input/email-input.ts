import { CliError } from '../lib/cli-error'
import { assertEmailHeaders } from './email-header-rules'
import { parseJsonObjectFlag } from './json-input'

export interface EmailAttachment {
  filename: string
  content: string
  contentType: string
  contentId?: string
}

export type EmailHeaders = Record<string, string>

interface EmailFields {
  from: string
  subject: string
  html?: string | null
  text?: string | null
  replyTo?: string | string[]
  cc?: string | string[]
  bcc?: string | string[]
  attachments?: EmailAttachment[]
  openTracking?: boolean | null
  clickTracking?: boolean | null
  headers?: EmailHeaders
}

export interface SendEmailRequest extends EmailFields {
  to: string | string[]
  scheduledAt?: string
}

export interface EmailBatchItem extends EmailFields {
  to: string
}

export interface EmailBatchBody {
  emails: EmailBatchItem[]
}

export const parseEmailHeaders = (value: string): EmailHeaders => {
  const input = parseJsonObjectFlag(value, '--headers')
  const headers: EmailHeaders = Object.create(null)

  for (const [name, entry] of Object.entries(input)) {
    if (typeof entry !== 'string') {
      throw new CliError('VALIDATION_ERROR', 'headers values must be strings')
    }

    headers[name] = entry
  }

  assertEmailHeaders(headers)

  return headers
}
