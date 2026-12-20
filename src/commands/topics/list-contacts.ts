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
import { table } from '~/output/table'
import type { Contact } from '~/types/contact-record'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'email', label: 'Email' },
  { key: 'subscribed', label: 'Subscribed', format: (v: boolean) => v ? 'Yes' : 'No' },
  { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
]

export default defineCommand({
  meta: { name: 'list-contacts', description: 'List contacts in a topic' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    id: { type: 'positional', description: 'Topic ID', required: true },
    search: { type: 'string', description: 'Search by contact email or data' },
    subscribed: { type: 'boolean', description: 'Filter by subscription state' }
  },
  async run({ args, rawArgs }) {
    const filter = contactFilter(args)

    if (filter === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk topics list-contacts',
      rawArgs,
      args,
      loading: 'Fetching contacts...',
      fetch: pagination => client.get<PaginationResult<Contact>>(apiPath`/topics/${args.id}/contacts`, { ...paginationQuery(pagination), ...filter }),
      render: (items) => table(items, columns),
      empty: args.search || args.subscribed !== undefined ? 'No matching contacts.' : 'No contacts in this topic.'
    })
  }
})
