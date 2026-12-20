import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { emailAnswer, rejectInvalidEmails } from '~/input/email-rules'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { confirmAction } from '~/prompts/confirm'
import type { UnsubscribeResponse } from '~/types/subscription'

export default defineCommand({
  meta: { name: 'unsubscribe', description: 'Unsubscribe a contact from marketing email' },
  args: {
    ...globalArgs,
    email: { type: 'string', description: 'Contact email' },
    'contact-id': { type: 'string', description: 'Contact ID (alternative to --email)' },
    'broadcast-id': { type: 'string', description: 'Broadcast ID the unsubscribe is attributed to' },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['contact-id', 'broadcast-id', 'email']) || rejectInvalidEmails(args, { email: 'subscription' })) {
      return
    }

    let email = args.email
    const contactId = args['contact-id']

    if (!email && !contactId && canPrompt()) {
      const result = await p.text({
        message: 'Email to unsubscribe',
        placeholder: 'contact@example.com',
        validate: emailAnswer('subscription')
      })

      if (p.isCancel(result)) {
        return
      }

      email = result
    }

    if (!email && !contactId) {
      usageError('Provide --email or --contact-id.')
      process.exitCode = 1

      return
    }

    const target = contactId ? `contact ${contactId}` : email

    if (!await confirmAction(`Unsubscribe ${target} from marketing email?`, args.yes)) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, string | number | boolean | undefined> = {}

    if (email) {
      body.email = email
    }

    if (contactId) {
      body.contactId = contactId
    }

    if (args['broadcast-id']) {
      body.broadcastId = args['broadcast-id']
    }

    try {
      const result = await withSpinner(
        { start: 'Unsubscribing...' },
        () => client.post<UnsubscribeResponse>('/subscriptions/unsubscribe', body)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else if (!result.changed) {
        success(`${result.contact.email} is already unsubscribed from marketing email`)
      } else {
        success(`${result.contact.email} unsubscribed from marketing email`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
