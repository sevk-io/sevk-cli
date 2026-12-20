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
import { runListCommand } from '~/command/list-command'
import { table } from '~/output/table'
import type { BroadcastEmail } from '~/types/broadcast'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'to', label: 'To' },
  { key: 'status', label: 'Status' },
  { key: 'opened', label: 'Opened' },
  { key: 'clicked', label: 'Clicked' },
  { key: 'created', label: 'Created' }
]

const mapItems = (items: BroadcastEmail[]) => {
  return items.map((e) => ({
    id: e.id,
    to: e.contact.email,
    status: e.status,
    opened: e.openedAt ? 'Yes' : '-',
    clicked: e.clickedAt ? 'Yes' : '-',
    created: new Date(e.createdAt).toLocaleDateString()
  }))
}

export default defineCommand({
  meta: { name: 'emails', description: 'List emails sent by a broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true },
    ...cursorPaginationArgs
  },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const endpoint = apiPath`/broadcasts/${args.id}/emails`

    const buildQuery = (pagination: PaginationRequest) => paginationQuery(pagination)

    await runListCommand({
      name: 'sevk broadcasts emails',
      rawArgs,
      args,
      loading: 'Fetching emails...',
      fetch: pagination => client.get<PaginationResult<BroadcastEmail>>(endpoint, buildQuery(pagination)),
      render: (items) => {
        console.log()
        table(mapItems(items), columns)
      },
      empty: 'No emails found.'
    })
  }
})
