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
import { type InboundRoute, inboundRouteColumns } from '~/output/inbound-route'
import { table } from '~/output/table'

export default defineCommand({
  meta: { name: 'list', description: 'List inbound forward routes' },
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
      return client.get<PaginationResult<InboundRoute>>(
        '/inbound-settings/routes',
        paginationQuery(pagination)
      )
    }

    await runListCommand({
      name: 'sevk inbound routes list',
      rawArgs,
      args,
      loading: 'Fetching routes...',
      fetch: fetchPage,
      render: items => table(items, inboundRouteColumns),
      empty: 'No routes found.'
    })
  }
})
