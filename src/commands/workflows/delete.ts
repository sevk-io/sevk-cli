import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete a workflow that has no running or waiting executions' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/workflows/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: () => `Delete workflow ${args.id}? It must have no running or waiting executions.`,
      start: 'Deleting workflow...',
      done: () => 'Workflow deleted'
    })
  }
})
