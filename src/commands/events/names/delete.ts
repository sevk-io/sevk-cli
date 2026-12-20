import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { globalArgs } from '~/args/args'
import { runDelete } from '~/command/delete-command'

export default defineCommand({
  meta: { name: 'delete', description: 'Delete an event name that no non-archived workflow (DRAFT, ACTIVE or PAUSED) uses' },
  args: {
    ...globalArgs,
    name: { type: 'positional', description: 'Event name', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/events/names/${args.name}`

    await runDelete({
      args,
      request: client => client.delete<{ name: string, deleted: true }>(path),
      question: () => `Delete event name ${args.name}?`,
      start: 'Deleting event name...',
      done: result => `Event name ${result.name} deleted`
    })
  }
})
