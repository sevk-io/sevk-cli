import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, isInteractive, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { confirmAction } from '~/prompts/confirm'

interface RotateWebhookResponse {
  id: string
  secret: string
}

export default defineCommand({
  meta: { name: 'rotate', description: 'Rotate a webhook signing secret and immediately invalidate the old secret' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Webhook ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Confirm immediate invalidation of the old signing secret' }
  },
  async run({ args }) {
    const path = apiPath`/webhooks/${args.id}/rotate`

    if (!await confirmAction(`Rotate webhook ${args.id}? The old signing secret will become invalid immediately. Update your webhook receiver with the new secret.`, args.yes, false)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Rotating signing secret...', success: 'Signing secret rotated' },
        () => client.post<RotateWebhookResponse>(path)
      )

      if (isJsonOutput(args) || !isInteractive()) {
        json(result)
      } else {
        console.log()
        keyValue([
          ['ID', result.id],
          ['Secret', result.secret]
        ])
        console.log()
        console.log('  Save the secret now and update your webhook receiver. It will not be shown again.')
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
