import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'
import type { DeleteResponse } from '~/types/delete-response'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete a contact' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Contact ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/contacts/${args.id}`

    await runDelete({
      args,
      request: client => client.delete<DeleteResponse>(path),
      question: () => `Delete contact ${args.id}?`,
      start: 'Deleting contact...',
      done: () => 'Contact deleted'
    })
  }
})
