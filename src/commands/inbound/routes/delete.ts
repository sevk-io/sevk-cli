import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete an inbound forward route' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Route ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/inbound-settings/routes/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: () => `Delete route ${args.id}?`,
      start: 'Deleting route...',
      done: () => 'Route deleted'
    })
  }
})
