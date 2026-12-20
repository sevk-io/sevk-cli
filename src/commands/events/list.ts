import { defineCommand } from 'citty'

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
  meta: { name: 'list', description: 'List events, newest first' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    ...eventFilterArgs,
    'contact-id': { type: 'string', description: 'Filter by contact ID' }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['name', 'from', 'to', 'contact-id'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const buildQuery = (pagination: PaginationRequest) => {
      const q = { ...paginationQuery(pagination), ...eventFilterQuery(args) }

      if (args['contact-id'] !== undefined) {
        q.contactId = args['contact-id']
      }

      return q
    }

    await runListCommand({
      name: 'sevk events list',
      rawArgs,
      args,
      loading: 'Fetching events...',
      fetch: pagination => client.get<PaginationResult<EventItem>>('/events', buildQuery(pagination)),
      render: (items) => table(eventRows(items), eventColumns)
    })
  }
})
