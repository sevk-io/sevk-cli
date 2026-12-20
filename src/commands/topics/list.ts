import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import {
  paginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { audienceFilterQuery } from '~/args/audience-filter'
import { runListCommand } from '~/command/list-command'
import { table } from '~/output/table'

interface Topic {
  id: string
  name: string
  createdAt: string
}

export default defineCommand({
  meta: { name: 'list', description: 'List topics' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    'audience-id': { type: 'string', description: 'Only topics in this audience' },
    search: { type: 'string', description: 'Search by name or description' }
  },
  async run({ args, rawArgs }) {
    const filter = audienceFilterQuery(args)

    if (filter === undefined || rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk topics list',
      rawArgs,
      args,
      loading: 'Fetching topics...',
      fetch: pagination => client.get<PaginationResult<Topic>>('/topics', { ...paginationQuery(pagination), ...filter }),
      render: items => table(items, [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name', shorten: true },
        { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
      ])
    })
  }
})
