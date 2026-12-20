import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

interface Topic {
  id: string
  name: string
}

export default defineCommand({
  meta: { name: 'update', description: 'Update a topic' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Topic ID', required: true },
    name: { type: 'string', description: 'New name' },
    description: { type: 'string', description: 'New description' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name'])) {
      return
    }

    const body: Record<string, string | number | boolean | undefined> = {}

    if (args.name !== undefined) {
      body.name = args.name
    }

    if (args.description !== undefined) {
      body.description = args.description
    }

    if (rejectEmptyUpdate(body, ['name', 'description'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const topic = await withSpinner(
        { start: 'Updating topic...' },
        () => client.put<Topic>(apiPath`/topics/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(topic)
      } else {
        success('Topic updated')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
