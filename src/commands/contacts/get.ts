import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Contact } from '~/types/contact-record'

const contactName = (value: unknown): string =>
  typeof value === 'string' && value ? value : '-'

export default defineCommand({
  meta: { name: 'get', description: 'Get contact details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Contact ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const contact = await withSpinner(
        { start: 'Fetching contact...' },
        () => client.get<Contact>(apiPath`/contacts/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(contact)
      } else {
        console.log()
        keyValue([
          ['ID', contact.id],
          ['Email', contact.email],
          ['External ID', contact.externalId ?? '-'],
          ['First Name', contactName(contact.data?.firstName)],
          ['Last Name', contactName(contact.data?.lastName)],
          ['Subscribed', contact.subscribed ? 'Yes' : 'No'],
          ['Created', new Date(contact.createdAt).toLocaleString()]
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
