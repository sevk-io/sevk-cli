import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { reportMissingFlags } from '~/args/missing-flags'
import {
  error,
  json,
  success
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'

interface MutationResponse {
  id: string
}

export default defineCommand({
  meta: { name: 'update', description: 'Reschedule an email' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Email ID', required: true },
    'scheduled-at': { type: 'string', description: 'New RFC 3339 delivery time, up to 30 days ahead' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['scheduled-at'])) {
      return
    }

    const path = apiPath`/emails/${args.id}`

    let scheduledAt = args['scheduled-at']

    if (!scheduledAt && canPrompt()) {
      const result = await p.text({
        message: 'New delivery time',
        placeholder: `${new Date(Date.now() + 86_400_000).toISOString().slice(0, 19)}Z`,
        validate: requiredAnswer()
      })

      if (p.isCancel(result)) {
        return
      }

      scheduledAt = result
    }

    if (!scheduledAt) {
      reportMissingFlags({ 'scheduled-at': scheduledAt })

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Rescheduling email...' },
        () => client.put<MutationResponse>(path, { scheduledAt })
      )

      if (isJsonOutput(args)) json(result)
      else success(`Email rescheduled (${result.id})`)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1
    }
  }
})
