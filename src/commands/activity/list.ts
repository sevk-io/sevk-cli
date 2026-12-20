import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationRequest, PaginationResult } from '~/api/pagination'
import {
  cursorPaginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { type ActivityAction, parseActivityActionList } from '~/args/activity-action'
import { getClientOpts, globalArgs } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import { runListCommand } from '~/command/list-command'
import { error } from '~/output/output'
import { table } from '~/output/table'
import { ACTIVITY_EVENT_TYPES, type ActivityEventType, type ActivityItem } from '~/types/activity-item'
import type { QueryParameters } from '~/types/client-types'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'action', label: 'Action' },
  { key: 'contact', label: 'Contact' },
  { key: 'description', label: 'Description', shorten: true },
  { key: 'createdAt', label: 'Date' }
]

const mapItems = (items: ActivityItem[]) => {
  return items.map((e) => ({
    id: e.id,
    action: e.action,
    contact: e.contact?.email || e.email?.to || e.contact?.id || '-',
    description: e.description || '-',
    createdAt: new Date(e.createdAt).toLocaleString()
  }))
}

export default defineCommand({
  meta: { name: 'list', description: 'List project activity' },
  args: {
    ...globalArgs,
    'event-type': { type: 'string', description: 'Filter by event type (EMAIL, SUBSCRIPTION) - case sensitive' },
    action: repeatableOption({ type: 'string', description: 'Filter by action, comma-separated (e.g. DELIVERED,OPENED,CLICKED)' }),
    from: { type: 'string', description: 'Only activity at or after this RFC 3339 time' },
    to: { type: 'string', description: 'Only activity at or before this RFC 3339 time' },
    search: { type: 'string', description: 'Search by email, subject, or broadcast name' },
    ...cursorPaginationArgs
  },
  async run({ args, cmd, rawArgs }) {
    if (rejectEmptyFlags(args, ['from', 'to', 'search'])) {
      return
    }

    if (rejectInvalidPagination(args)) {
      return
    }

    const params: {
      eventType?: ActivityEventType
      action?: ActivityAction[]
      from?: string
      to?: string
      search?: string
    } = {}
    let eventType: ActivityEventType | undefined
    let actions: ActivityAction[] | undefined

    try {
      eventType = parseEnumFlag(args['event-type'], '--event-type', ACTIVITY_EVENT_TYPES)
      actions = args.action !== undefined ? parseActivityActionList(optionValues(cmd, 'action', args.action) ?? []) : undefined
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (eventType) {
      params.eventType = eventType
    }

    if (actions) {
      params.action = actions
    }

    if (args.from) {
      params.from = args.from
    }

    if (args.to) {
      params.to = args.to
    }

    if (args.search) {
      params.search = args.search
    }

    const buildQuery = (pagination: PaginationRequest): QueryParameters => ({
      ...params,
      ...paginationQuery(pagination)
    })

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk activity list',
      rawArgs,
      args,
      loading: 'Fetching activity...',
      fetch: pagination => client.get<PaginationResult<ActivityItem>>('/activity', buildQuery(pagination)),
      render: (items) => {
        console.log()
        table(mapItems(items), columns)
      },
      empty: 'No activity found.'
    })
  }
})
