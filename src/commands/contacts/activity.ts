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
import { table } from '~/output/table'
import type { ActivityItem } from '~/types/activity-item'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'action', label: 'Action' },
  { key: 'description', label: 'Description', shorten: true, format: (v: string) => v || '-' },
  { key: 'createdAt', label: 'Date', format: (v: string) => new Date(v).toLocaleString() }
]

export default defineCommand({
  meta: { name: 'activity', description: 'List activity for a contact' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    id: { type: 'positional', description: 'Contact ID', required: true },
    from: { type: 'string', description: 'Only activity at or after this RFC 3339 time' },
    to: { type: 'string', description: 'Only activity at or before this RFC 3339 time' }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['from', 'to'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const range: { from?: string, to?: string } = {}

    if (args.from) {
      range.from = args.from
    }

    if (args.to) {
      range.to = args.to
    }

    const buildQuery = (pagination: PaginationRequest) => ({ ...range, ...paginationQuery(pagination) })

    await runListCommand({
      name: 'sevk contacts activity',
      rawArgs,
      args,
      loading: 'Fetching activity...',
      fetch: pagination => client.get<PaginationResult<ActivityItem>>(apiPath`/contacts/${args.id}/activity`, buildQuery(pagination)),
      render: (items) => table(items, columns)
    })
  }
})
