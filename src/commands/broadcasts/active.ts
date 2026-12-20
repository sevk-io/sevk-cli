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
import { formatBroadcastStatus } from '~/output/broadcast-status'
import { table } from '~/output/table'
import type { ActiveBroadcast } from '~/types/broadcast'

export default defineCommand({
  meta: { name: 'active', description: 'List broadcasts that are starting, sending or cancelling' },
  args: { ...globalArgs, ...paginationArgs },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk broadcasts active',
      rawArgs,
      args,
      loading: 'Fetching active broadcasts...',
      fetch: pagination => client.get<PaginationResult<ActiveBroadcast>>('/broadcasts/active', paginationQuery(pagination)),
      render: items => table(items, [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name', shorten: true },
        { key: 'status', label: 'Status', format: formatBroadcastStatus },
        { key: 'sentCount', label: 'Sent' },
        { key: 'failedCount', label: 'Failed' },
        { key: 'recipientCount', label: 'Recipients' },
        { key: 'scheduledAt', label: 'Scheduled', format: (v: string) => v ? new Date(v).toLocaleString() : '-' }
      ]),
      empty: 'No active broadcasts.'
    })
  }
})
