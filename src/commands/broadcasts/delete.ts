import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import { broadcastLabel, type BroadcastSummary } from '~/output/broadcast-label'
import { confirmationTarget } from '~/prompts/confirmation-target'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete a DRAFT, CANCELLED or FAILED broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/broadcasts/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: async client => `Delete broadcast ${await confirmationTarget<BroadcastSummary>(client, apiPath`/broadcasts/${args.id}`, args.id, broadcastLabel)}?`,
      start: 'Deleting broadcast...',
      done: () => 'Broadcast deleted'
    })
  }
})
