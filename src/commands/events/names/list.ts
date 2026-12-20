import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import {
  paginationArgs,
  paginationQuery,
  type PaginationResult,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { runListCommand } from '~/command/list-command'
import { type EventDefinition, eventDefinitionColumns } from '~/output/event-definition'
import { table } from '~/output/table'

export default defineCommand({
  meta: { name: 'list', description: 'List event names with their schemas' },
  args: { ...globalArgs, ...paginationArgs },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk events names list',
      rawArgs,
      args,
      loading: 'Fetching event names...',
      fetch: pagination => client.get<PaginationResult<EventDefinition>>('/events/names', paginationQuery(pagination)),
      render: items => table(items, eventDefinitionColumns)
    })
  }
})
