import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import { inboundLabel, type InboundSummary } from '~/output/inbound-label'
import { confirmationTarget } from '~/prompts/confirmation-target'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete an inbound email' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Inbound email ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/inbound/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: async client => `Delete inbound email ${await confirmationTarget<InboundSummary>(client, path, args.id, inboundLabel)}?`,
      start: 'Deleting inbound email...',
      done: () => 'Inbound email deleted'
    })
  }
})
