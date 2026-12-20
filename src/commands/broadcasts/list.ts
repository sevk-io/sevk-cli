import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import { paginationArgs, paginationQuery } from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { statusSearchFilter } from '~/args/status-search-filter'
import { runListCommand } from '~/command/list-command'
import { BROADCAST_STATUSES, formatBroadcastStatus } from '~/output/broadcast-status'
import { table } from '~/output/table'
import type { Broadcast } from '~/types/broadcast'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name', shorten: true },
  { key: 'subject', label: 'Subject', shorten: true },
  { key: 'status', label: 'Status', format: formatBroadcastStatus },
  { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
]

export default defineCommand({
  meta: { name: 'list', description: 'List broadcasts' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    status: { type: 'string', description: `Filter by status (${BROADCAST_STATUSES.join(', ')})` },
    search: { type: 'string', description: 'Search by name or subject' }
  },
  async run({ args, rawArgs }) {
    const filter = statusSearchFilter(args, BROADCAST_STATUSES)

    if (filter === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk broadcasts list',
      rawArgs,
      args,
      loading: 'Fetching broadcasts...',
      fetch: pagination => client.get<PaginationResult<Broadcast>>('/broadcasts', { ...paginationQuery(pagination), ...filter }),
      render: (items) => table(items, columns)
    })
  }
})
