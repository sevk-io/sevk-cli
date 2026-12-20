import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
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

interface Topic {
  id: string
}

export default defineCommand({
  meta: { name: 'create', description: 'Create a topic' },
  args: {
    ...globalArgs,
    'audience-id': { type: 'string', description: 'Audience ID', required: true },
    name: { type: 'string', description: 'Topic name' },
    description: { type: 'string', description: 'Topic description' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['audience-id', 'name'])) {
      return
    }

    let name = args.name

    if (!name && canPrompt()) {
      const result = await p.text({ message: 'Topic name', validate: requiredAnswer() })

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
    const body: Record<string, string | number | boolean | undefined> = {
      audienceId: args['audience-id'],
      name
    }

    if (args.description !== undefined) {
      body.description = args.description
    }

    try {
      const topic = await withSpinner(
        { start: 'Creating topic...' },
        () => client.post<Topic>('/topics', body)
      )

      if (isJsonOutput(args)) {
        json(topic)
      } else {
        success(`Topic created (${topic.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
