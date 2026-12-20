import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import type { PaginationResult } from '~/api/pagination'
import { paginationArgs, paginationQuery } from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { statusSearchFilter } from '~/args/status-search-filter'
import { runListCommand } from '~/command/list-command'
import { pc } from '~/output/colors'
import { table } from '~/output/table'
import { formatWorkflowStatus, WORKFLOW_STATUSES, type WorkflowStatus } from '~/output/workflow-status'
import type { EmailType } from '~/types/email-record'

interface WorkflowListItem {
  id: string
  name: string
  status: WorkflowStatus
  emailType: EmailType
  publishedEmailType: EmailType | null
  blockedExecutionCount: number
  updatedAt: string
}

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name', shorten: true },
  { key: 'status', label: 'Status', format: formatWorkflowStatus },
  { key: 'emailType', label: 'Type' },
  { key: 'blockedExecutionCount', label: 'Blocked', format: (v: number) => v > 0 ? pc.yellow(String(v)) : '-' },
  { key: 'updatedAt', label: 'Updated', format: (v: string) => new Date(v).toLocaleDateString() }
]

const liveRows = (items: WorkflowListItem[]) =>
  items.map(item => ({ ...item, emailType: item.publishedEmailType ?? item.emailType }))

export default defineCommand({
  meta: { name: 'list', description: 'List workflows' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    status: { type: 'string', description: `Filter by status (${WORKFLOW_STATUSES.join(', ')})` },
    search: { type: 'string', description: 'Search by name' }
  },
  async run({ args, rawArgs }) {
    const filter = statusSearchFilter(args, WORKFLOW_STATUSES)

    if (filter === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    await runListCommand({
      name: 'sevk workflows list',
      rawArgs,
      args,
      loading: 'Fetching workflows...',
      fetch: pagination => client.get<PaginationResult<WorkflowListItem>>('/workflows', { ...paginationQuery(pagination), ...filter }),
      render: (items) => table(liveRows(items), columns)
    })
  }
})
