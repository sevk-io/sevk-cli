import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import {
  paginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { runListCommand } from '~/command/list-command'
import { table } from '~/output/table'
import type { Audience } from '~/types/audience-record'

export default defineCommand({
  meta: { name: 'list', description: 'List audiences' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    search: { type: 'string', description: 'Search by name or description' }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['search'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const query: Record<string, string | number | boolean | undefined> = {}

    if (args.search) {
      query.search = args.search
    }

    await runListCommand({
      name: 'sevk audiences list',
      rawArgs,
      args,
      loading: 'Fetching audiences...',
      fetch: pagination => client.get<PaginationResult<Audience>>('/audiences', { ...paginationQuery(pagination), ...query }),
      render: items => table(items, [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name', shorten: true },
        { key: 'contactsCount', label: 'Contacts' },
        { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
      ])
    })
  }
})
