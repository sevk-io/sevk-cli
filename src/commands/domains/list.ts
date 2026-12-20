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
import { pc } from '~/output/colors'
import { table } from '~/output/table'
import type { Domain } from '~/types/domain'

export const buildDomainsListQuery = (
  pagination: PaginationRequest,
  verified?: boolean
): Record<string, string | number | boolean | undefined> => {
  const query = paginationQuery(pagination)

  if (verified !== undefined) {
    query.verified = String(verified)
  }

  return query
}

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'domain', label: 'Domain' },
  { key: 'verified', label: 'Verified', format: (v: boolean) => (v ? pc.green('Yes') : pc.red('No')) },
  { key: 'region', label: 'Region', format: (v: string) => v || pc.dim('-') },
  { key: 'createdAt', label: 'Created', format: (v: string) => new Date(v).toLocaleDateString() }
]

export default defineCommand({
  meta: { name: 'list', description: 'List all domains' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    verified: { type: 'boolean', description: 'Show only domains that passed full outbound verification' }
  },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const buildQuery = (pagination: PaginationRequest) =>
      buildDomainsListQuery(pagination, args.verified)

    await runListCommand({
      name: 'sevk domains list',
      rawArgs,
      args,
      loading: 'Fetching domains...',
      fetch: pagination => client.get<PaginationResult<Domain>>('/domains', buildQuery(pagination)),
      render: items => table(items, columns)
    })
  }
})
