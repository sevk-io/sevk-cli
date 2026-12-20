import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { table } from '~/output/table'

interface WebhookEventsResponse {
  items: {
    name: string
    category: 'EMAIL' | 'SUBSCRIPTION' | 'BROADCAST' | 'WORKFLOW'
    description: string
  }[]
}

export default defineCommand({
  meta: { name: 'events', description: 'List available webhook event types' },
  args: { ...globalArgs },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Fetching events...' },
        () => client.get<WebhookEventsResponse>('/webhooks/events')
      )

      if (isJsonOutput(args)) {
        json(data)
      } else {
        console.log()
        table(data.items, [
          { key: 'name', label: 'Event' },
          { key: 'category', label: 'Category' },
          { key: 'description', label: 'Description' }
        ])
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
