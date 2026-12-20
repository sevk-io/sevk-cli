import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { lazyClient } from '~/api/lazy-client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { broadcastLabel, type BroadcastSummary } from '~/output/broadcast-label'
import {
  error,
  json,
  success
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { confirmAction } from '~/prompts/confirm'
import { confirmationTarget } from '~/prompts/confirmation-target'

interface CancelledBroadcast {
  id: string
  status: string
}

export default defineCommand({
  meta: { name: 'cancel', description: 'Cancel a scheduled, starting, or sending broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/broadcasts/${args.id}/cancel`
    const connect = lazyClient(getClientOpts(args))

    if (!await confirmAction(async () => `Cancel broadcast ${await confirmationTarget<BroadcastSummary>(await connect(), apiPath`/broadcasts/${args.id}`, args.id, broadcastLabel)}?`, args.yes)) {
      return
    }

    const client = await connect()

    try {
      const result = await withSpinner(
        { start: 'Cancelling broadcast...' },
        () => client.post<CancelledBroadcast>(path)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else if (result.status === 'CANCELLED') {
        success(`Broadcast ${result.id} cancelled`)
      } else {
        success(`Cancellation requested for broadcast ${result.id} (status: ${result.status})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
