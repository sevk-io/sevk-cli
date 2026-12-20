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
import { countOf } from '~/output/plural'
import { table } from '~/output/table'
import type { Webhook } from '~/output/webhook'

const COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'url', label: 'URL' },
  { key: 'events', label: 'Events' },
  { key: 'enabled', label: 'Enabled' },
  { key: 'failures', label: 'Failures' },
  { key: 'lastDelivery', label: 'Last delivery' },
  { key: 'lastFailure', label: 'Last failure' }
]

const formatDate = (value: string | null): string => value ? new Date(value).toLocaleString() : '-'

const renderWebhooks = (items: Webhook[]): void => {
  const rows = items.map(webhook => ({
    id: webhook.id,
    url: webhook.url,
    events: countOf(webhook.events.length, 'event'),
    enabled: webhook.disabledAt ? 'Disabled' : webhook.enabled ? 'Yes' : 'No',
    failures: webhook.failureCount,
    lastDelivery: formatDate(webhook.lastDeliveryAt),
    lastFailure: formatDate(webhook.lastFailureAt)
  }))

  console.log()
  table(rows, COLUMNS)
  console.log()
}

export default defineCommand({
  meta: { name: 'list', description: 'List webhooks' },
  args: { ...globalArgs, ...paginationArgs },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const buildQuery = (pagination: PaginationRequest) =>
      paginationQuery(pagination)

    await runListCommand({
      name: 'sevk webhooks list',
      rawArgs,
      args,
      loading: 'Fetching webhooks...',
      fetch: pagination => client.get<PaginationResult<Webhook>>('/webhooks', buildQuery(pagination)),
      render: renderWebhooks,
      empty: 'No webhooks found.'
    })
  }
})
