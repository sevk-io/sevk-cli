import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import { parseWebhookEventList } from '~/args/webhook-event'
import { rejectInvalidWebhookUrl } from '~/input/webhook-url'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Webhook } from '~/output/webhook'
import { webhookRows } from '~/output/webhook'

export default defineCommand({
  meta: { name: 'update', description: 'Update a webhook' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Webhook ID', required: true },
    url: { type: 'string', description: 'Webhook URL' },
    events: repeatableOption({ type: 'string', description: 'Comma-separated event types' }),
    enabled: { type: 'string', description: 'Enable/disable webhook: true or false' }
  },
  async run({ args, cmd }) {
    if (rejectEmptyFlags(args, ['url']) || rejectInvalidWebhookUrl(args.url)) {
      return
    }

    const body: Record<string, string | string[] | boolean> = {}

    if (args.url !== undefined) {
      body.url = args.url
    }

    try {
      if (args.events !== undefined) {
        body.events = parseWebhookEventList(optionValues(cmd, 'events', args.events) ?? [])
      }

      if (args.enabled !== undefined) {
        body.enabled = parseBooleanFlag(args.enabled, '--enabled')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (rejectEmptyUpdate(body, ['url', 'events', 'enabled'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const webhook = await withSpinner(
        { start: 'Updating webhook...', success: 'Webhook updated' },
        () => client.put<Webhook>(apiPath`/webhooks/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(webhook)
      } else {
        console.log()
        keyValue(webhookRows(webhook))
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
