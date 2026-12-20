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
import type { Segment } from '~/types/segment-record'

export default defineCommand({
  meta: { name: 'list', description: 'List segments' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    'audience-id': { type: 'string', description: 'Only segments in this audience' },
    search: { type: 'string', description: 'Search by name' }
  },
  async run({ args, rawArgs }) {
    const filter = audienceFilterQuery(args)

    if (filter === undefined || rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk segments list',
      rawArgs,
      args,
      loading: 'Fetching segments...',
      fetch: pagination => client.get<PaginationResult<Segment>>('/segments', { ...paginationQuery(pagination), ...filter }),
      render: items => table(items, [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name', shorten: true },
        { key: 'operator', label: 'Op' },
        { key: 'rules', label: 'Rules', format: (rules: Segment['rules']) => String(rules.length) },
        { key: 'lastRunCount', label: 'Last count', format: (v: unknown) => v == null ? '-' : String(v) },
        { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
      ])
    })
  }
})
