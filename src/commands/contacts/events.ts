import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import type { PaginationRequest, PaginationResult } from '~/api/pagination'
import {
  cursorPaginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { runListCommand } from '~/command/list-command'
import {
  eventColumns,
  eventFilterArgs,
  eventFilterQuery,
  type EventItem,
  eventRows
} from '~/output/event-list'
import { table } from '~/output/table'

export default defineCommand({
  meta: { name: 'events', description: 'List events for a contact' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    ...eventFilterArgs,
    id: { type: 'positional', description: 'Contact ID', required: true }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['name', 'from', 'to'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const buildQuery = (pagination: PaginationRequest) => ({ ...paginationQuery(pagination), ...eventFilterQuery(args) })

    await runListCommand({
      name: 'sevk contacts events',
      rawArgs,
      args,
      loading: 'Fetching events...',
      fetch: pagination => client.get<PaginationResult<EventItem>>(apiPath`/contacts/${args.id}/events`, buildQuery(pagination)),
      render: (items) => table(eventRows(items), eventColumns)
    })
  }
})
