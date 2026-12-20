import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationRequest, PaginationResult } from '~/api/pagination'
import {
  paginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { runListCommand } from '~/command/list-command'
import { table } from '~/output/table'
import type { BlocklistEntry } from '~/types/blocklist-entry'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'type', label: 'Type' },
  { key: 'value', label: 'Value' },
  { key: 'reason', label: 'Reason', shorten: true, format: (value: string | null) => value ?? '-' },
  {
    key: 'createdAt',
    label: 'Created',
    format: (value: string) => new Date(value).toLocaleDateString()
  }
]

export default defineCommand({
  meta: { name: 'list', description: 'List inbound blocklist entries' },
  args: {
    ...globalArgs,
    ...paginationArgs
  },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const fetchPage = (pagination: PaginationRequest) => {
      return client.get<PaginationResult<BlocklistEntry>>(
        '/inbound-settings/blocklist',
        paginationQuery(pagination)
      )
    }

    await runListCommand({
      name: 'sevk inbound blocklist list',
      rawArgs,
      args,
      loading: 'Fetching blocklist...',
      fetch: fetchPage,
      render: items => table(items, columns),
      empty: 'No blocklist entries found.'
    })
  }
})
