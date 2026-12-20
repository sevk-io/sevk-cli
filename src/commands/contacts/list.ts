import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import {
  cursorPaginationArgs,
  paginationQuery
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { contactFilter } from '~/args/contact-filter'
import { runListCommand } from '~/command/list-command'
import { type ContactRow, contactTable } from '~/output/contact-table'

export default defineCommand({
  meta: { name: 'list', description: 'List contacts' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    search: { type: 'string', description: 'Search by email or data' },
    'external-id': { type: 'string', description: 'Filter by exact external ID' },
    'exclude-audience-id': { type: 'string', description: 'Exclude contacts in this audience' },
    subscribed: { type: 'boolean', description: 'Filter by subscription state' }
  },
  async run({ args, rawArgs }) {
    const filter = contactFilter(args, ['exclude-audience-id', 'external-id'])

    if (filter === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk contacts list',
      rawArgs,
      args,
      loading: 'Fetching contacts...',
      fetch: pagination => client.get<PaginationResult<ContactRow>>('/contacts', { ...paginationQuery(pagination), ...filter, externalId: args['external-id'], excludeAudienceId: args['exclude-audience-id'] }),
      render: contactTable
    })
  }
})
