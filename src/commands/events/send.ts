import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { type IdempotencyHeader, idempotencyHeader } from '~/api/idempotency-key'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { eventArgs, readEventBody } from '~/command/event-command'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

interface SendEventResponse {
  id: string
  name: string
  contactId: string
  occurredAt: string
}

export default defineCommand({
  meta: { name: 'send', description: 'Send an event for a contact' },
  args: {
    ...globalArgs,
    ...eventArgs({
      contactData: 'Contact data to merge before workflows run, as a JSON object',
      backfill: 'Record a past event without starting workflows'
    }),
    'idempotency-key': { type: 'string', description: 'Optional Idempotency-Key header (1-255 chars). Retries with the same key and body within 24h replay the response only if sevk recorded the event.' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['idempotency-key'])) {
      return
    }

    const body = readEventBody(args)

    if (body === undefined) {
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

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Sending event...' },
        () => client.post<SendEventResponse>('/events', body, extraHeaders)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`Event accepted (${result.id}) for contact ${result.contactId}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
