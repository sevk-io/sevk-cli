import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Webhook } from '~/output/webhook'
import { webhookRows } from '~/output/webhook'

export default defineCommand({
  meta: { name: 'get', description: 'Get a webhook' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Webhook ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const webhook = await withSpinner(
        { start: 'Fetching webhook...' },
        () => client.get<Webhook>(apiPath`/webhooks/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(webhook)
      } else {
        const fmtDate = (v: string | null | undefined) => (v ? new Date(v).toLocaleString() : '-')
        console.log()
        keyValue([
          ...webhookRows(webhook),
          ['Signing secret', webhook.hasSecret ? 'Set' : 'None'],
          ['Failure count', String(webhook.failureCount)],
          ['Last failure', fmtDate(webhook.lastFailureAt)],
          ['Last delivery', fmtDate(webhook.lastDeliveryAt)],
          ['Disabled at', fmtDate(webhook.disabledAt)],
          ['Created', fmtDate(webhook.createdAt)]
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
