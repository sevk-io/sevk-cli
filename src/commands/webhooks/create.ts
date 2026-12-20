import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import type { WebhookEventType } from '~/args/webhook-event'
import { parseWebhookEventList } from '~/args/webhook-event'
import { rejectInvalidWebhookUrl, webhookUrlAnswer } from '~/input/webhook-url'
import {
  error,
  json,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { CreatedWebhook } from '~/output/webhook'
import { webhookRows } from '~/output/webhook'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'

export default defineCommand({
  meta: { name: 'create', description: 'Create a webhook' },
  args: {
    ...globalArgs,
    url: { type: 'string', description: 'Webhook URL' },
    events: repeatableOption({ type: 'string', description: 'Comma-separated event types (e.g. email.sent,email.delivered)' }),
    enabled: { type: 'string', description: 'Enable webhook (true/false)', default: 'true' }
  },
  async run({ args, cmd }) {
    if (rejectEmptyFlags(args, ['url']) || rejectInvalidWebhookUrl(args.url)) {
      return
    }

    let url = args.url
    let events: WebhookEventType[] | undefined
    let enabled: boolean | undefined

    try {
      const given = optionValues(cmd, 'events', args.events)

      events = given === undefined ? undefined : parseWebhookEventList(given)

      enabled = parseBooleanFlag(args.enabled, '--enabled')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (!url && canPrompt()) {
      const result = await p.text({
        message: 'Webhook URL',
        placeholder: 'https://example.com/webhook',
        validate: webhookUrlAnswer
      })

      if (p.isCancel(result)) {
        return
      }

      url = result
    }

    if (!url) {
      usageError('URL is required. Use --url.')
      process.exitCode = 1

      return
    }

    if (!events && canPrompt()) {
      const result = await p.text({
        message: 'Events (comma-separated)',
        placeholder: 'email.sent,email.delivered,email.opened',
        validate: requiredAnswer()
      })

      if (p.isCancel(result)) {
        return
      }

      try {
        events = parseWebhookEventList([result])
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (!events) {
      usageError('Events are required. Use --events.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const webhook = await withSpinner(
        { start: 'Creating webhook...', success: 'Webhook created' },
        () => client.post<CreatedWebhook>('/webhooks', {
          url,
          events,
          enabled: enabled ?? true
        })
      )

      if (isJsonOutput(args)) {
        json(webhook)
      } else {
        console.log()
        keyValue([...webhookRows(webhook), ['Secret', webhook.secret || '-']])
        console.log()
        if (webhook.secret) {
          console.log('  Save the secret - it will not be shown again.')
          console.log()
        }
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
