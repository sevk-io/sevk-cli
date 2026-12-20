import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Audience } from '~/types/audience-record'

export default defineCommand({
  meta: { name: 'get', description: 'Get audience details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Audience ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const audience = await withSpinner(
        { start: 'Fetching audience...' },
        () => client.get<Audience>(apiPath`/audiences/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(audience)
      } else {
        console.log()
        keyValue([
          ['ID', audience.id],
          ['Name', audience.name],
          ['Contacts', String(audience.contactsCount)],
          ['Created', new Date(audience.createdAt).toLocaleString()]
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
