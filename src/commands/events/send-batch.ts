import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { type IdempotencyHeader, idempotencyHeader } from '~/api/idempotency-key'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags, rejectEmptyOperand } from '~/args/empty-flag'
import type { EventBatchBody } from '~/input/event-input'
import { readBatchFile } from '~/input/json-file'
import { type IdBatchResults, printIdBatch } from '~/output/batch-results'
import {
  error
} from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'send-batch', description: 'Send up to 500 events from a JSON file ({events: [{name, contactId | email | externalId, ...}]})' },
  args: {
    ...globalArgs,
    file: { type: 'positional', description: 'Path to JSON file; accepts an array or {events:[...]}', required: true },
    'idempotency-key': { type: 'string', description: 'Optional Idempotency-Key header (1-255 chars). Replays the same response on retries within 24h once the batch recorded an event.' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.file, 'File') || rejectEmptyFlags(args, ['idempotency-key'])) {
      return
    }

    let extraHeaders: IdempotencyHeader | undefined

    try {
      extraHeaders = idempotencyHeader(args['idempotency-key'])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let body: EventBatchBody

    try {
      body = await readBatchFile(args.file, 'events')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: `Sending ${countOf(body.events.length, 'event')}...` },
        () => client.post<IdBatchResults>('/events/batch', body, extraHeaders)
      )

      printIdBatch(result, isJsonOutput(args), {
        summary: `${result.successCount} accepted, ${result.failedCount} rejected`,
        rejected: `No events accepted (${result.failedCount} rejected)`,
        label: index => `Event ${index + 1}`,
        failureHeading: `${countOf(result.failedCount, 'error')}:`
      })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
