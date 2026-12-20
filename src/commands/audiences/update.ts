import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { audienceVisibilityHelp, parseAudienceVisibility } from '~/args/audience-visibility'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

interface Audience {
  id: string
}

export default defineCommand({
  meta: { name: 'update', description: 'Update an audience' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Audience ID', required: true },
    name: { type: 'string', description: 'New name' },
    description: { type: 'string', description: 'New description' },
    'visibility': { type: 'string', description: audienceVisibilityHelp }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name'])) {
      return
    }

    const visibility = parseAudienceVisibility(args.visibility)

    if (visibility === null) {
      return
    }

    const body: Record<string, string | number | boolean | undefined> = {}

    if (args.name !== undefined) {
      body.name = args.name
    }

    if (args.description !== undefined) {
      body.description = args.description
    }

    if (visibility) {
      body.visibility = visibility
    }

    if (rejectEmptyUpdate(body, ['name', 'description', 'visibility'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const audience = await withSpinner(
        { start: 'Updating audience...' },
        () => client.put<Audience>(apiPath`/audiences/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(audience)
      } else {
        success('Audience updated')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
