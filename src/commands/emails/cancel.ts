import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { confirmAction } from '~/prompts/confirm'

interface CancelledEmail {
  id: string
  status: string
}

export default defineCommand({
  meta: { name: 'cancel', description: 'Cancel a scheduled email' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Email ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/emails/${args.id}/cancel`

    if (!await confirmAction(`Cancel email ${args.id}?`, args.yes)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Cancelling email...' },
        () => client.post<CancelledEmail>(path)
      )

      if (isJsonOutput(args)) json(result)
      else success(`Email cancelled (${result.id}, ${result.status})`)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1
    }
  }
})
