import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import {
  cursorPaginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { runListCommand } from '~/command/list-command'
import { pc } from '~/output/colors'
import { error } from '~/output/output'
import { table } from '~/output/table'
import { INBOUND_STATUSES, type InboundListItem } from '~/types/inbound-email'

export default defineCommand({
  meta: { name: 'list', description: 'List inbound emails' },
  args: {
    ...globalArgs,
    ...cursorPaginationArgs,
    status: { type: 'string', description: `Filter by status (${INBOUND_STATUSES.join('|')})` },
    'domain-id': { type: 'string', description: 'Filter by domain id' },
    search: { type: 'string', description: 'Search across from, to and subject' },
    'broadcast-id': { type: 'string', description: 'Only replies to this broadcast' },
    'is-spam': { type: 'boolean', description: 'Filter by spam flag (--no-is-spam for unflagged)' },
    'is-virus': { type: 'boolean', description: 'Filter by virus flag (--no-is-virus for unflagged)' }
  },
  async run({ args, rawArgs }) {
    if (rejectEmptyFlags(args, ['domain-id', 'broadcast-id', 'search'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const query: Record<string, string | number | boolean | undefined> = {}

    if (args.status !== undefined) {
      try {
        query.status = parseEnumFlag(args.status, '--status', INBOUND_STATUSES, {
          uppercase: true
        })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['domain-id'] !== undefined) {
      query.domainId = args['domain-id']
    }

    if (args['broadcast-id'] !== undefined) {
      query.broadcastId = args['broadcast-id']
    }

    if (args.search) {
      query.search = args.search
    }

    if (args['is-spam'] !== undefined) {
      query.isSpam = args['is-spam']
    }

    if (args['is-virus'] !== undefined) {
      query.isVirus = args['is-virus']
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk inbound list',
      rawArgs,
      args,
      loading: 'Fetching inbound emails...',
      fetch: pagination => client.get<PaginationResult<InboundListItem>>('/inbound', { ...paginationQuery(pagination), ...query }),
      render: items => table(items, [
        { key: 'id', label: 'ID' },
        { key: 'from', label: 'From' },
        { key: 'to', label: 'To' },
        { key: 'subject', label: 'Subject', shorten: true, format: (v: string) => v || pc.dim('(no subject)') },
        { key: 'status', label: 'Status' },
        { key: 'receivedAt', label: 'Received', format: (v: string) => new Date(v).toLocaleString() }
      ]),
      empty: 'No inbound emails found.'
    })
  }
})
