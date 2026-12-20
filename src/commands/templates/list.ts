import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationRequest, PaginationResult } from '~/api/pagination'
import {
  paginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { runListCommand } from '~/command/list-command'
import { table } from '~/output/table'
import type { Template } from '~/types/template-record'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'title', label: 'Title', shorten: true },
  { key: 'style', label: 'Style' },
  { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
]

export default defineCommand({
  meta: { name: 'list', description: 'List templates' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    search: { type: 'string', description: 'Search by title or content' }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['search'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const buildQuery = (pagination: PaginationRequest) => {
      const q = paginationQuery(pagination)

      if (args.search) {
        q.search = args.search
      }

      return q
    }

    await runListCommand({
      name: 'sevk templates list',
      rawArgs,
      args,
      loading: 'Fetching templates...',
      fetch: pagination => client.get<PaginationResult<Template>>('/templates', buildQuery(pagination)),
      render: (items) => table(items, columns)
    })
  }
})
