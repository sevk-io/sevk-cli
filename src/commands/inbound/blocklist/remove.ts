import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'remove', description: 'Remove an entry from the inbound blocklist' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Blocklist entry ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/inbound-settings/blocklist/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: () => `Remove blocklist entry ${args.id}?`,
      start: 'Removing blocklist entry...',
      done: () => 'Blocklist entry removed'
    })
  }
})
