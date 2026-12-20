import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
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
  meta: { name: 'list-contacts', description: 'List contacts in an audience' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    id: { type: 'positional', description: 'Audience ID', required: true },
    search: { type: 'string', description: 'Search by email or data' },
    subscribed: { type: 'boolean', description: 'Filter by subscription state' },
    'exclude-topic-id': { type: 'string', description: 'Exclude contacts already in this topic' }
  },
  async run({ args, rawArgs }) {
    const filter = contactFilter(args, ['exclude-topic-id'])

    if (filter === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk audiences list-contacts',
      rawArgs,
      args,
      loading: 'Fetching contacts...',
      fetch: pagination => client.get<PaginationResult<ContactRow>>(apiPath`/audiences/${args.id}/contacts`, { ...paginationQuery(pagination), ...filter, excludeTopicId: args['exclude-topic-id'] }),
      render: contactTable
    })
  }
})
