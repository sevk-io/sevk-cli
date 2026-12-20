import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseContactDataFlags } from '~/input/contact-input'
import { emailAnswer, rejectInvalidEmails } from '~/input/email-rules'
import type { JsonObject } from '~/input/json-input'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import type { SubscribeResponse } from '~/types/subscription'

export default defineCommand({
  meta: { name: 'subscribe', description: 'Subscribe a contact' },
  args: {
    ...globalArgs,
    email: { type: 'string', description: 'Contact email' },
    'audience-id': { type: 'string', description: 'Audience ID' },
    data: { type: 'string', description: 'Contact data as a JSON object' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['audience-id', 'email', 'data']) || rejectInvalidEmails(args, { email: 'subscription' })) {
      return
    }

    let data: JsonObject | undefined

    try {
      data = parseContactDataFlags({ dataJson: args.data }, { allowNull: false })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let email = args.email

    if (!email && canPrompt()) {
      const result = await p.text({
        message: 'Email to subscribe',
        placeholder: 'contact@example.com',
        validate: emailAnswer('subscription')
      })

      if (p.isCancel(result)) {
        return
      }

      email = result
    }

    if (!email) {
      usageError('Email is required. Use --email.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, unknown> = { email }

    if (args['audience-id']) {
      body.audienceId = args['audience-id']
    }

    if (data !== undefined) {
      body.data = data
    }

    try {
      const result = await withSpinner(
        { start: 'Subscribing...' },
        () => client.post<SubscribeResponse>('/subscriptions/subscribe', body)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else if (!result.changed) {
        success(`${email} is already subscribed`)
      } else {
        success(`${email} subscribed`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
