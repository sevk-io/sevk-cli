import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { parseContactDataFlags } from '~/input/contact-input'
import { rejectInvalidEmails } from '~/input/email-rules'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'update', description: 'Update a contact' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Contact ID', required: true },
    email: { type: 'string', description: 'New email' },
    'external-id': { type: 'string', description: 'Your own ID for this contact' },
    'clear-external-id': { type: 'boolean', description: 'Remove the external ID from this contact' },
    'first-name': { type: 'string', description: 'First name, or empty to remove it' },
    'last-name': { type: 'string', description: 'Last name, or empty to remove it' },
    data: { type: 'string', description: 'Contact data as a JSON object, or null to clear it' },
    subscribed: { type: 'boolean', description: 'Subscription status (--no-subscribed to unsubscribe)' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['email', 'external-id', 'data']) || rejectInvalidEmails(args, { email: 'contact' })) {
      return
    }

    if (args['external-id'] !== undefined && args['clear-external-id']) {
      usageError('--external-id and --clear-external-id are mutually exclusive, pass only one')
      process.exitCode = 1

      return
    }

    const body: Record<string, unknown> = {}

    if (args.email !== undefined) {
      body.email = args.email
    }

    if (args['external-id'] !== undefined) {
      body.externalId = args['external-id']
    }

    if (args['clear-external-id']) {
      body.externalId = null
    }

    if (args.subscribed !== undefined) {
      body.subscribed = args.subscribed
    }

    try {
      const data = parseContactDataFlags({
        dataJson: args.data,
        firstName: args['first-name'],
        lastName: args['last-name']
      }, { allowNull: true })

      if (data !== undefined) {
        body.data = data
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (rejectEmptyUpdate(body, [
      'email',
      'external-id',
      'clear-external-id',
      'first-name',
      'last-name',
      'data',
      'subscribed'
    ])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const contact = await withSpinner(
        { start: 'Updating contact...' },
        () => client.put(apiPath`/contacts/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(contact)
      } else {
        success('Contact updated')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
