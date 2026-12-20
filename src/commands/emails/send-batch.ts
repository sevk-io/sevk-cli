import { render } from 'sevk'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { type IdempotencyHeader, idempotencyHeader } from '~/api/idempotency-key'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseNullableBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags, rejectEmptyOperand } from '~/args/empty-flag'
import type { EmailBatchBody, EmailBatchItem } from '~/input/email-input'
import { readBatchFile } from '~/input/json-file'
import { isJsonObject } from '~/input/json-input'
import { CliError } from '~/lib/cli-error'
import { type IdBatchResults, printIdBatch } from '~/output/batch-results'
import { error } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'send-batch', description: 'Send a batch of emails from a JSON file' },
  args: {
    ...globalArgs,
    file: { type: 'positional', description: 'Path to JSON file with emails array', required: true },
    'open-tracking': { type: 'string', description: 'Open tracking for emails that do not set their own: on|off|default (default uses the domain setting)' },
    'click-tracking': { type: 'string', description: 'Click tracking for emails that do not set their own: on|off|default (default uses the domain setting)' },
    'idempotency-key': { type: 'string', description: 'Optional Idempotency-Key header for the batch (1-255 chars). Retries with the same key and body within 24h replay the stored response once sevk reserved the batch. A batch rejected before that, for example for quota or balance, releases its key.' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.file, 'File') || rejectEmptyFlags(args, ['idempotency-key'])) {
      return
    }

    let openTracking: boolean | null | undefined
    let clickTracking: boolean | null | undefined
    let extraHeaders: IdempotencyHeader | undefined

    try {
      openTracking = parseNullableBooleanFlag(args['open-tracking'], '--open-tracking')
      clickTracking = parseNullableBooleanFlag(args['click-tracking'], '--click-tracking')
      extraHeaders = idempotencyHeader(args['idempotency-key'])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let body: EmailBatchBody

    try {
      body = await readBatchFile(args.file, 'emails')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    try {
      body.emails = body.emails.map((email, index) => {
        if (!isJsonObject(email)) {
          return email
        }

        const { markup, ...next }: EmailBatchItem & { markup?: unknown } = email

        if (typeof markup === 'string' && markup.trim() === '') {
          if (!next.html && !next.text) {
            throw new CliError('USAGE_ERROR', `emails[${index}]: markup is empty and the email has no html or text`)
          }
        } else if (typeof markup === 'string') {
          next.html = render(markup)
        } else if (markup !== undefined) {
          return email
        }

        if (openTracking !== undefined && next.openTracking === undefined) {
          next.openTracking = openTracking
        }

        if (clickTracking !== undefined && next.clickTracking === undefined) {
          next.clickTracking = clickTracking
        }

        return next
      })

      const client = await createClient(getClientOpts(args))
      const result = await withSpinner(
        {
          start: `Sending ${countOf(body.emails.length, 'email')}...`
        },
        () => client.post<IdBatchResults>('/emails/batch', body, extraHeaders)
      )

      printIdBatch(result, isJsonOutput(args), {
        summary: `${result.successCount} accepted, ${result.failedCount} failed`,
        rejected: `No emails accepted (${result.failedCount} failed)`,
        label: index => `#${index + 1} ${String(body.emails[index]?.to ?? '')}`
      })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
