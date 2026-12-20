import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { audienceVisibilityHelp, parseAudienceVisibility } from '~/args/audience-visibility'
import { rejectEmptyFlags } from '~/args/empty-flag'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'

interface Audience {
  id: string
}

export default defineCommand({
  meta: { name: 'create', description: 'Create an audience' },
  args: {
    ...globalArgs,
    name: { type: 'string', description: 'Audience name' },
    description: { type: 'string', description: 'Audience description' },
    'visibility': { type: 'string', description: `${audienceVisibilityHelp} (defaults to PRIVATE)` }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name'])) {
      return
    }

    const visibility = parseAudienceVisibility(args.visibility)

    if (visibility === null) {
      return
    }

    let name = args.name

    if (!name && canPrompt()) {
      const result = await p.text({
        message: 'Audience name',
        validate: requiredAnswer()
      })

      if (p.isCancel(result)) {
        return
      }

      name = result
    }

    if (!name) {
      usageError('Name is required. Use --name.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, string | number | boolean | undefined> = { name }

    if (args.description !== undefined) {
      body.description = args.description
    }

    if (visibility) {
      body.visibility = visibility
    }

    try {
      const audience = await withSpinner(
        { start: 'Creating audience...' },
        () => client.post<Audience>('/audiences', body)
      )

      if (isJsonOutput(args)) {
        json(audience)
      } else {
        success(`Audience created (${audience.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
