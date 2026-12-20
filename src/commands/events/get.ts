import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { stringifyJson } from '~/lib/exact-json'
import { type EventItem, outcomeLine } from '~/output/event-list'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'get', description: 'Get event details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Event ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const event = await withSpinner(
        { start: 'Fetching event...' },
        () => client.get<EventItem>(apiPath`/events/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(event)
      } else {
        const pairs: [string, string][] = [
          ['ID', event.id],
          ['Name', event.name],
          ['Contact', event.contactEmail ?? event.contactId],
          ['Source', event.source],
          ['Backfill', event.backfill ? 'Yes' : 'No'],
          ['Depth', String(event.depth)],
          ['Data', stringifyJson(event.data)],
          ['Occurred', new Date(event.occurredAt).toLocaleString()],
          ['Dispatched', event.dispatchedAt ? new Date(event.dispatchedAt).toLocaleString() : '-'],
          ['Created', new Date(event.createdAt).toLocaleString()]
        ]

        for (const outcome of event.outcomes ?? []) {
          pairs.push(outcomeLine(outcome))
        }

        console.log()
        keyValue(pairs)
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
